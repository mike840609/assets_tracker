import { afterEach, describe, expect, it, vi } from "vitest";
import { followCachedLaunch, NAV_READY_MESSAGE } from "@/components/layout/cached-page-refresh";
import { purgeNavCache } from "@/lib/nav-cache";

type Listener = (event: MessageEvent) => void;

/** A service worker container whose worker answers through `answer`. */
function fakeContainer({ controlled = true } = {}) {
  const listeners = new Set<Listener>();
  const calls: string[] = [];
  const controller = { postMessage: vi.fn(() => calls.push("post")) };
  const container = {
    controller: controlled ? controller : null,
    addEventListener: vi.fn((_type: string, listener: Listener) => {
      calls.push("listen");
      listeners.add(listener);
    }),
    removeEventListener: vi.fn((_type: string, listener: Listener) => listeners.delete(listener)),
    startMessages: vi.fn(() => calls.push("start")),
  };
  const answer = (data: unknown) =>
    listeners.forEach((listener) => listener({ data } as MessageEvent));
  return {
    container: container as unknown as ServiceWorkerContainer,
    controller,
    listeners,
    calls,
    answer,
  };
}

const state = (value: string) => ({ type: "astt:nav-state", state: value });

function handlers() {
  return { setWaiting: vi.fn(), refresh: vi.fn(), reload: vi.fn() };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("followCachedLaunch", () => {
  it("does nothing on a page no worker controls", () => {
    const { container, controller } = fakeContainer({ controlled: false });

    followCachedLaunch(container, handlers())();
    followCachedLaunch(undefined, handlers())();

    expect(controller.postMessage).not.toHaveBeenCalled();
  });

  it("listens before asking, so the worker's answer cannot be missed", () => {
    const { container, controller, calls } = fakeContainer();

    followCachedLaunch(container, handlers());

    expect(calls).toEqual(["listen", "start", "post"]);
    expect(controller.postMessage).toHaveBeenCalledWith({ type: NAV_READY_MESSAGE });
  });

  it("spins while the worker waits, then refreshes into the stored copy", () => {
    const { container, answer } = fakeContainer();
    const page = handlers();
    followCachedLaunch(container, page);

    answer(state("pending"));
    expect(page.setWaiting).toHaveBeenLastCalledWith(true);
    answer(state("fresh"));

    expect(page.setWaiting).toHaveBeenLastCalledWith(false);
    expect(page.refresh).toHaveBeenCalledOnce();
    expect(page.reload).not.toHaveBeenCalled();
  });

  it("reloads when the server now redirects", () => {
    const { container, answer } = fakeContainer();
    const page = handlers();
    followCachedLaunch(container, page);

    answer(state("reload"));

    expect(page.reload).toHaveBeenCalledOnce();
    expect(page.refresh).not.toHaveBeenCalled();
  });

  it("stops spinning and keeps the copy when the worker gives up", () => {
    const { container, answer } = fakeContainer();
    const page = handlers();
    followCachedLaunch(container, page);

    answer(state("pending"));
    answer(state("kept"));

    expect(page.setWaiting).toHaveBeenLastCalledWith(false);
    expect(page.refresh).not.toHaveBeenCalled();
    expect(page.reload).not.toHaveBeenCalled();
  });

  it("stops spinning on its own when the worker never answers again", () => {
    vi.useFakeTimers();
    const { container, answer } = fakeContainer();
    const page = handlers();
    followCachedLaunch(container, page, 20_000);

    answer(state("pending"));
    vi.advanceTimersByTime(19_999);
    expect(page.setWaiting).toHaveBeenLastCalledWith(true);
    vi.advanceTimersByTime(1);

    expect(page.setWaiting).toHaveBeenLastCalledWith(false);
  });

  it("does not stop a later spin with the limit of an answered one", () => {
    vi.useFakeTimers();
    const { container, answer } = fakeContainer();
    const page = handlers();
    followCachedLaunch(container, page, 20_000);

    answer(state("pending"));
    answer(state("fresh"));
    page.setWaiting.mockClear();
    vi.advanceTimersByTime(20_000);

    expect(page.setWaiting).not.toHaveBeenCalled();
  });

  it("ignores messages meant for other listeners", () => {
    const { container, answer } = fakeContainer();
    const page = handlers();
    followCachedLaunch(container, page);

    answer("astt:nav-cache-purged");
    answer({ type: "other", state: "fresh" });

    expect(page.setWaiting).not.toHaveBeenCalled();
    expect(page.refresh).not.toHaveBeenCalled();
  });

  it("stops listening and drops its limit on unmount", () => {
    vi.useFakeTimers();
    const { container, answer, listeners } = fakeContainer();
    const page = handlers();
    const stop = followCachedLaunch(container, page, 20_000);
    answer(state("pending"));
    page.setWaiting.mockClear();

    stop();
    vi.advanceTimersByTime(20_000);

    expect(listeners.size).toBe(0);
    expect(page.setWaiting).not.toHaveBeenCalled();
  });
});

describe("purgeNavCache", () => {
  function stubWorker(worker: { postMessage: ReturnType<typeof vi.fn> } | null) {
    vi.stubGlobal("navigator", {
      serviceWorker: { getRegistration: async () => (worker ? { active: worker } : undefined) },
    });
  }

  it("resolves once the worker confirms the purge", async () => {
    const worker = {
      postMessage: vi.fn((_message: unknown, [port]: MessagePort[]) =>
        port.postMessage("astt:nav-cache-purged"),
      ),
    };
    stubWorker(worker);

    await expect(purgeNavCache(60_000)).resolves.toBeUndefined();
    expect(worker.postMessage).toHaveBeenCalledWith("astt:purge-nav-cache", [
      expect.any(MessagePort),
    ]);
  });

  it("waits for the confirmation rather than resolving on send", async () => {
    vi.useFakeTimers();
    stubWorker({ postMessage: vi.fn() });
    let done = false;

    void purgeNavCache(1000).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(999);
    expect(done).toBe(false);
    // A worker that never replies (an older version) delays the reload this long at most.
    await vi.advanceTimersByTimeAsync(1);

    expect(done).toBe(true);
  });

  it("resolves at once with no registered worker", async () => {
    stubWorker(null);
    await expect(purgeNavCache(60_000)).resolves.toBeUndefined();
  });

  it("resolves at once where service workers are unavailable", async () => {
    vi.stubGlobal("navigator", {});
    await expect(purgeNavCache(60_000)).resolves.toBeUndefined();
  });

  it("resolves when looking up the registration fails", async () => {
    vi.stubGlobal("navigator", {
      serviceWorker: { getRegistration: () => Promise.reject(new Error("insecure context")) },
    });
    await expect(purgeNavCache(60_000)).resolves.toBeUndefined();
  });
});
