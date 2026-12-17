import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { NAV_READY_MESSAGE, revalidationAction } from "@/components/layout/cached-page-refresh";

interface RequestStub {
  method: string;
  url: string;
  destination?: string;
  mode?: string;
  cache?: string;
}

interface ResponseStub {
  body: string;
  ok: boolean;
  status: number;
  type: string;
  redirected?: boolean;
  headers?: { get: (name: string) => string | null };
  clone: () => ResponseStub;
}

interface FetchEventStub {
  request: RequestStub;
  respondWith: (response: unknown) => void;
  waitUntil: (promise: Promise<unknown>) => void;
  preloadResponse: Promise<ResponseStub | undefined>;
  resultingClientId: string;
}

interface CacheStub {
  match: (request: RequestStub | string) => Promise<ResponseStub | undefined>;
  put: (request: RequestStub | string, response: ResponseStub) => Promise<void>;
  keys: () => Promise<RequestStub[]>;
  delete: (request: RequestStub) => Promise<boolean>;
}

const REFRESHABLE_HEADER = "x-astt-refreshable";

type FetchListener = (event: FetchEventStub) => void;
type LifecycleListener = (event: { waitUntil: (promise: Promise<unknown>) => void }) => void;
type ClientStub = { id: string; postMessage: ReturnType<typeof vi.fn> };
type MessageListener = (event: {
  data: unknown;
  source?: ClientStub;
  ports?: { postMessage: ReturnType<typeof vi.fn> }[];
  waitUntil: (promise: Promise<unknown>) => void;
}) => void;

function makeResponse(
  body: string,
  onClone?: () => void,
  opts?: {
    status?: number;
    type?: string;
    ok?: boolean;
    redirected?: boolean;
    date?: string;
    refreshable?: boolean;
  },
): ResponseStub {
  const status = opts?.status ?? 200;
  const type = opts?.type ?? "basic";
  const ok = opts?.ok ?? (status >= 200 && status < 300);
  const redirected = opts?.redirected ?? false;
  const date = opts?.date;
  const headers: Record<string, string | undefined> = {
    date,
    [REFRESHABLE_HEADER]: opts?.refreshable ? "1" : undefined,
  };
  return {
    body,
    ok,
    status,
    type,
    redirected,
    headers: { get: (name) => headers[name.toLowerCase()] ?? null },
    clone: () => {
      onClone?.();
      return makeResponse(body, onClone, { ...opts, status, type, ok, redirected });
    },
  };
}

function createCache(): CacheStub & {
  get: (request: RequestStub) => ResponseStub | undefined;
  failNextPut: (error?: Error) => void;
  failNextDelete: () => void;
} {
  const entries = new Map<string, ResponseStub>();
  const keyFor = (request: RequestStub | string) =>
    typeof request === "string" ? request : request.url;
  let putError: Error | undefined;
  let deleteFails = false;

  return {
    async match(request) {
      if (typeof request === "string") {
        if (entries.has(request)) return entries.get(request);
        // support "/offline" resolving to "https://astt.app/offline"
        for (const [k, v] of entries) {
          if (k.endsWith(request)) return v;
        }
        return undefined;
      }
      const direct = entries.get(keyFor(request));
      if (direct) return direct;
      // fallback: if request url ends with stored key (for "/offline" stored as full url)
      return undefined;
    },
    async put(request, response) {
      if (putError) {
        const error = putError;
        putError = undefined;
        throw error;
      }
      entries.set(keyFor(request), response);
    },
    async keys() {
      return [...entries.keys()].map((url) => ({ method: "GET", url }));
    },
    async delete(request) {
      if (deleteFails) {
        deleteFails = false;
        throw new Error("cache delete failed");
      }
      return entries.delete(keyFor(request));
    },
    get(request) {
      return entries.get(keyFor(request));
    },
    failNextPut(error = new Error("cache put failed")) {
      putError = error;
    },
    failNextDelete() {
      deleteFails = true;
    },
  };
}

function loadFetchListener() {
  let fetchListener: FetchListener | undefined;
  let activateListener: LifecycleListener | undefined;
  let messageListener: MessageListener | undefined;
  const cache = createCache();
  const cacheEvents: string[] = [];
  let cacheOpenCount = 0;
  const networkFetch = vi.fn<(request: RequestStub) => Promise<ResponseStub>>();
  const serviceWorker = {
    location: { origin: "https://astt.app" },
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
    registration: { navigationPreload: { enable: vi.fn(async () => {}) } },
    addEventListener(type: string, listener: unknown) {
      if (type === "fetch") fetchListener = listener as FetchListener;
      if (type === "activate") activateListener = listener as LifecycleListener;
      if (type === "message") messageListener = listener as MessageListener;
    },
  };
  const caches = {
    open: vi.fn(async () => {
      cacheEvents.push(`open-${++cacheOpenCount}`);
      return cache;
    }),
    keys: vi.fn(async () => []),
    delete: vi.fn(async () => true),
  };

  const source = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
  runInNewContext(source, {
    self: serviceWorker,
    fetch: networkFetch,
    caches,
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
  });

  if (!fetchListener) throw new Error("public/sw.js did not register a fetch listener");
  if (!activateListener) throw new Error("public/sw.js did not register an activate listener");
  if (!messageListener) throw new Error("public/sw.js did not register a message listener");
  return {
    fetchListener,
    activateListener,
    messageListener,
    networkFetch,
    cache,
    caches,
    cacheEvents,
  };
}

/** A hydrated page announcing itself from its window, as CachedPageRefresh does. */
function pageAsks(messageListener: MessageListener, clientId: string): ClientStub {
  const client = { id: clientId, postMessage: vi.fn() };
  messageListener({ data: { type: NAV_READY_MESSAGE }, source: client, waitUntil: () => {} });
  return client;
}

/** What the page does with each message the worker sent it. */
function actionsOf(client: ClientStub) {
  return client.postMessage.mock.calls.map(([message]) => revalidationAction(message));
}

async function dispatchActivate(activateListener: LifecycleListener) {
  const pending: Promise<unknown>[] = [];
  activateListener({ waitUntil: (promise) => pending.push(promise.catch(() => {})) });
  await Promise.all(pending);
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toUTCString();
}

function dispatchFetch(
  fetchListener: FetchListener,
  request: RequestStub,
  preload?: ResponseStub | Promise<ResponseStub | undefined>,
  opts?: { preloadError?: unknown; clientId?: string },
) {
  let responsePromise: Promise<unknown> | undefined;
  const respondWith = vi.fn((response: unknown) => {
    responsePromise = Promise.resolve(response);
  });
  const pending: Promise<unknown>[] = [];
  const waitUntil = vi.fn((promise: Promise<unknown>) => {
    pending.push(Promise.resolve(promise).catch(() => {}));
  });

  fetchListener({
    request,
    respondWith,
    waitUntil,
    preloadResponse:
      opts && "preloadError" in opts ? Promise.reject(opts.preloadError) : Promise.resolve(preload),
    resultingClientId: opts?.clientId ?? "",
  } as FetchEventStub);

  return {
    respondWith,
    waitUntil,
    async waitUntilAll() {
      // waitUntil callbacks can register more work, so drain until stable.
      for (let i = 0; i < 5 && pending.length; i += 1) {
        await Promise.all([...pending]);
        await flushMicrotasks();
      }
    },
    async body() {
      const response = (await responsePromise) as ResponseStub;
      return response.body;
    },
    async response() {
      return (await responsePromise) as ResponseStub;
    },
  };
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

describe("service worker fetch boundary", () => {
  it("returns a cached static asset immediately and refreshes it in the background", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    const request = { method: "GET", url: "https://astt.app/_next/static/chunk.js" };
    await cache.put(request, makeResponse("cached"));
    networkFetch.mockResolvedValueOnce(makeResponse("fresh"));

    const event = dispatchFetch(fetchListener, request);

    expect(event.respondWith).toHaveBeenCalledOnce();
    expect(await event.body()).toBe("cached");
    expect(networkFetch).toHaveBeenCalledWith(request);

    await flushMicrotasks();

    expect(cache.get(request)?.body).toBe("fresh");
  });

  it("waits for the network when a cacheable static asset is missing", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    const request = { method: "GET", url: "https://astt.app/icons/icon-192.png" };
    networkFetch.mockResolvedValueOnce(makeResponse("icon"));

    const event = dispatchFetch(fetchListener, request);

    expect(event.respondWith).toHaveBeenCalledOnce();
    expect(await event.body()).toBe("icon");
    expect(cache.get(request)?.body).toBe("icon");
  });

  it("clones a network response before opening the cache for its write", async () => {
    const { fetchListener, networkFetch, cacheEvents } = loadFetchListener();
    const request = { method: "GET", url: "https://astt.app/icon.svg" };
    networkFetch.mockResolvedValueOnce(makeResponse("fresh", () => cacheEvents.push("clone")));

    const event = dispatchFetch(fetchListener, request);

    await expect(event.body()).resolves.toBe("fresh");
    expect(cacheEvents.slice(0, 3)).toEqual(["open-1", "clone", "open-2"]);
  });

  it("serves a network response even when cache storage write fails on a miss", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    const request = { method: "GET", url: "https://astt.app/icon.svg" };
    cache.failNextPut();
    networkFetch.mockResolvedValueOnce(makeResponse("fresh"));

    const event = dispatchFetch(fetchListener, request);

    expect(event.respondWith).toHaveBeenCalledOnce();
    await expect(event.body()).resolves.toBe("fresh");

    await flushMicrotasks();

    expect(cache.get(request)).toBeUndefined();
  });

  it("intercepts navigation requests for documents via navigation handler", async () => {
    const { fetchListener, networkFetch } = loadFetchListener();
    networkFetch.mockResolvedValueOnce(makeResponse("<html>icon</html>"));
    const event = dispatchFetch(fetchListener, {
      method: "GET",
      url: "https://astt.app/icon",
      destination: "document",
      mode: "navigate",
    });

    expect(event.respondWith).toHaveBeenCalledOnce();
    await expect(event.body()).resolves.toBe("<html>icon</html>");
    expect(networkFetch).toHaveBeenCalledOnce();
  });

  it("does not intercept API requests", () => {
    const { fetchListener, networkFetch } = loadFetchListener();
    const event = dispatchFetch(fetchListener, {
      method: "GET",
      url: "https://astt.app/api/accounts",
    });

    expect(networkFetch).not.toHaveBeenCalled();
    expect(event.respondWith).not.toHaveBeenCalled();
  });

  it("does not intercept cross-origin GET requests", () => {
    const { fetchListener, networkFetch } = loadFetchListener();
    const event = dispatchFetch(fetchListener, {
      method: "GET",
      url: "https://lh3.googleusercontent.com/avatar.png",
    });

    expect(networkFetch).not.toHaveBeenCalled();
    expect(event.respondWith).not.toHaveBeenCalled();
  });

  it("does not intercept non-GET requests", () => {
    const { fetchListener, networkFetch } = loadFetchListener();
    const event = dispatchFetch(fetchListener, {
      method: "POST",
      url: "https://astt.app/icons/icon-192.png",
    });

    expect(networkFetch).not.toHaveBeenCalled();
    expect(event.respondWith).not.toHaveBeenCalled();
  });

  it("caches a successful navigation and serves it on offline fallback", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    const nav = { method: "GET", url: "https://astt.app/", mode: "navigate" } as RequestStub;
    networkFetch.mockResolvedValueOnce(makeResponse("<html>home</html>"));
    await cache.put(
      { method: "GET", url: "https://astt.app/offline" } as RequestStub,
      makeResponse("<html>offline</html>"),
    );
    const ev1 = dispatchFetch(fetchListener, nav);
    await expect(ev1.body()).resolves.toBe("<html>home</html>");
    await flushMicrotasks();
    // second navigation offline should hit cache
    networkFetch.mockRejectedValueOnce(new Error("offline"));
    const ev2 = dispatchFetch(fetchListener, nav);
    await expect(ev2.body()).resolves.toBe("<html>home</html>");
  });

  it("does not cache 3xx navigation responses", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    const nav = { method: "GET", url: "https://astt.app/", mode: "navigate" } as RequestStub;
    networkFetch.mockResolvedValueOnce({
      body: "",
      ok: false,
      clone() {
        return this;
      },
      status: 302,
      type: "basic",
    } as unknown as ResponseStub);
    const ev = dispatchFetch(fetchListener, nav);
    await ev.body().catch(() => {});
    expect(cache.get(nav)).toBeUndefined();
  });

  it("falls back to offline page when navigation has no cache", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    await cache.put(
      { method: "GET", url: "https://astt.app/offline" } as RequestStub,
      makeResponse("offline"),
    );
    networkFetch.mockRejectedValueOnce(new Error("offline"));
    const ev = dispatchFetch(fetchListener, {
      method: "GET",
      url: "https://astt.app/unknown",
      mode: "navigate",
    } as RequestStub);
    await expect(ev.body()).resolves.toBe("offline");
  });

  it("uses navigationPreload response when available", async () => {
    const { fetchListener, cache } = loadFetchListener();
    await cache.put(
      { method: "GET", url: "https://astt.app/offline" } as RequestStub,
      makeResponse("offline"),
    );
    const nav = { method: "GET", url: "https://astt.app/", mode: "navigate" } as RequestStub;
    const preload = makeResponse("<html>preload</html>");
    const ev = dispatchFetch(fetchListener, nav, preload);
    await expect(ev.body()).resolves.toBe("<html>preload</html>");
    await flushMicrotasks();
    expect(cache.get(nav)?.body).toBe("<html>preload</html>");
  });

  it("returns cached response at timeout for a slow navigation preload with a fresh cache and warms cache after late preload", async () => {
    vi.useFakeTimers();
    try {
      const { fetchListener, cache } = loadFetchListener();
      const nav = { method: "GET", url: "https://astt.app/", mode: "navigate" } as RequestStub;
      await cache.put(nav, makeResponse("<html>cached</html>"));
      let settlePreload: (response: ResponseStub) => void = () => {};
      const preload = new Promise<ResponseStub>((resolve) => {
        settlePreload = resolve;
      });

      const ev = dispatchFetch(fetchListener, nav, preload);
      await vi.advanceTimersByTimeAsync(0);
      const responseAtTimeout = new Promise<ResponseStub | undefined>((resolve) => {
        setTimeout(() => resolve(undefined), 3001);
      });
      const response = Promise.race([ev.response(), responseAtTimeout]);
      await vi.advanceTimersByTimeAsync(3001);
      await expect(response).resolves.toMatchObject({
        body: "<html>cached</html>",
      });

      settlePreload(makeResponse("<html>preload</html>"));
      await ev.waitUntilAll();
      expect(cache.get(nav)?.body).toBe("<html>preload</html>");
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not cache opaque navigation responses", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    const nav = { method: "GET", url: "https://astt.app/", mode: "navigate" } as RequestStub;
    networkFetch.mockResolvedValueOnce({
      body: "opaque",
      ok: true,
      clone() {
        return this;
      },
      status: 200,
      type: "opaque",
    } as unknown as ResponseStub);
    const ev = dispatchFetch(fetchListener, nav);
    await ev.body().catch(() => {});
    await flushMicrotasks();
    expect(cache.get(nav)).toBeUndefined();
  });

  it("does not cache failed navigation responses", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    const nav = { method: "GET", url: "https://astt.app/", mode: "navigate" } as RequestStub;
    networkFetch.mockResolvedValueOnce({
      body: "error",
      ok: false,
      clone() {
        return this;
      },
      status: 500,
      type: "basic",
    } as unknown as ResponseStub);
    const ev = dispatchFetch(fetchListener, nav);
    await ev.body().catch(() => {});
    await flushMicrotasks();
    expect(cache.get(nav)).toBeUndefined();
  });
  it("falls back to the offline page when the navigation preload request fails", async () => {
    // Regression: `event.preloadResponse` rejects on network error. Awaiting it
    // outside the try/catch rejected respondWith and killed the offline fallback
    // on exactly the browsers that support navigation preload.
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    await cache.put(
      { method: "GET", url: "https://astt.app/offline" } as RequestStub,
      makeResponse("offline"),
    );
    networkFetch.mockRejectedValueOnce(new Error("offline"));

    const ev = dispatchFetch(
      fetchListener,
      { method: "GET", url: "https://astt.app/", mode: "navigate" } as RequestStub,
      undefined,
      { preloadError: new Error("preload failed with a network error") },
    );

    await expect(ev.body()).resolves.toBe("offline");
  });

  it("retries over the network when only the navigation preload failed", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    await cache.put(
      { method: "GET", url: "https://astt.app/offline" } as RequestStub,
      makeResponse("offline"),
    );
    networkFetch.mockResolvedValueOnce(makeResponse("<html>home</html>"));

    const ev = dispatchFetch(
      fetchListener,
      { method: "GET", url: "https://astt.app/", mode: "navigate" } as RequestStub,
      undefined,
      { preloadError: new Error("preload failed with a network error") },
    );

    await expect(ev.body()).resolves.toBe("<html>home</html>");
  });

  it("serves the cached page past the timeout and still warms the cache from the slow request", async () => {
    vi.useFakeTimers();
    try {
      const { fetchListener, networkFetch, cache } = loadFetchListener();
      const nav = { method: "GET", url: "https://astt.app/", mode: "navigate" } as RequestStub;
      await cache.put(nav, makeResponse("<html>stale</html>"));
      let settleNetwork: (response: ResponseStub) => void = () => {};
      networkFetch.mockReturnValueOnce(
        new Promise<ResponseStub>((resolve) => {
          settleNetwork = resolve;
        }),
      );

      const ev = dispatchFetch(fetchListener, nav);
      await vi.advanceTimersByTimeAsync(3000);
      await expect(ev.body()).resolves.toBe("<html>stale</html>");

      settleNetwork(makeResponse("<html>fresh</html>"));
      await ev.waitUntilAll();
      expect(cache.get(nav)?.body).toBe("<html>fresh</html>");
    } finally {
      vi.useRealTimers();
    }
  });

  it("waits the longer offline timeout before showing the offline page for an uncached route", async () => {
    vi.useFakeTimers();
    try {
      const { fetchListener, networkFetch, cache } = loadFetchListener();
      await cache.put(
        { method: "GET", url: "https://astt.app/offline" } as RequestStub,
        makeResponse("offline"),
      );
      let settleNetwork: (response: ResponseStub) => void = () => {};
      networkFetch.mockReturnValueOnce(
        new Promise<ResponseStub>((resolve) => {
          settleNetwork = resolve;
        }),
      );

      const ev = dispatchFetch(fetchListener, {
        method: "GET",
        url: "https://astt.app/",
        mode: "navigate",
      } as RequestStub);
      const response = ev.response();
      // A slow uncached page must not be called offline at the cached-route timeout.
      await vi.advanceTimersByTimeAsync(3000);
      expect(await Promise.race([response, Promise.resolve(undefined)])).toBeUndefined();
      await vi.advanceTimersByTimeAsync(12000);
      const timedOutResponse = await Promise.race([response, Promise.resolve(undefined)]);
      expect(timedOutResponse).toMatchObject({ body: "offline" });

      settleNetwork(makeResponse("<html>slow but online</html>"));
      await ev.waitUntilAll();
      expect(cache.get({ method: "GET", url: "https://astt.app/", mode: "navigate" })?.body).toBe(
        "<html>slow but online</html>",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("prefers the offline page over a navigation cache entry older than a day", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    const nav = { method: "GET", url: "https://astt.app/", mode: "navigate" } as RequestStub;
    await cache.put(
      nav,
      makeResponse("<html>ancient</html>", undefined, {
        date: new Date(Date.now() - 48 * 60 * 60 * 1000).toUTCString(),
      }),
    );
    await cache.put(
      { method: "GET", url: "https://astt.app/offline" } as RequestStub,
      makeResponse("offline"),
    );
    networkFetch.mockRejectedValueOnce(new Error("offline"));

    const ev = dispatchFetch(fetchListener, nav);

    await expect(ev.body()).resolves.toBe("offline");
  });

  it("drops cached authenticated pages when a /login navigation happens", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    const home = { method: "GET", url: "https://astt.app/", mode: "navigate" } as RequestStub;
    const login = { method: "GET", url: "https://astt.app/login", mode: "navigate" } as RequestStub;
    await cache.put(home, makeResponse("<html>dashboard</html>"));
    await cache.put(
      { method: "GET", url: "https://astt.app/offline" } as RequestStub,
      makeResponse("offline"),
    );
    networkFetch.mockResolvedValueOnce(makeResponse("<html>login</html>"));

    const ev = dispatchFetch(fetchListener, login);
    await expect(ev.body()).resolves.toBe("<html>login</html>");
    await ev.waitUntilAll();

    expect(cache.get(home)).toBeUndefined();
    expect(cache.get(login)).toBeUndefined();
    await expect(cache.match("/offline")).resolves.toBeDefined();
  });

  it("does not repopulate navigation cache when a slow uncached page resolves after logout", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    const home = { method: "GET", url: "https://astt.app/", mode: "navigate" } as RequestStub;
    const login = { method: "GET", url: "https://astt.app/login", mode: "navigate" } as RequestStub;

    let settleHome: (response: ResponseStub) => void = () => {};
    networkFetch
      .mockReturnValueOnce(
        new Promise<ResponseStub>((resolve) => {
          settleHome = resolve;
        }),
      )
      .mockResolvedValueOnce(makeResponse("<html>login</html>"));

    const homeEvent = dispatchFetch(fetchListener, home);
    await flushMicrotasks();
    const loginEvent = dispatchFetch(fetchListener, login);
    await expect(loginEvent.body()).resolves.toBe("<html>login</html>");
    await loginEvent.waitUntilAll();

    settleHome(makeResponse("<html>private dashboard</html>"));
    await expect(homeEvent.body()).resolves.toBe("<html>private dashboard</html>");
    await homeEvent.waitUntilAll();

    expect(cache.get(home)).toBeUndefined();
  });

  it("does not intercept top-level navigations to API routes", () => {
    const { fetchListener, networkFetch } = loadFetchListener();
    const ev = dispatchFetch(fetchListener, {
      method: "GET",
      url: "https://astt.app/api/export/portfolio.csv",
      mode: "navigate",
    } as RequestStub);

    expect(networkFetch).not.toHaveBeenCalled();
    expect(ev.respondWith).not.toHaveBeenCalled();
  });

  it("does not cache a navigation response that followed a redirect", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    const nav = { method: "GET", url: "https://astt.app/", mode: "navigate" } as RequestStub;
    networkFetch.mockResolvedValueOnce(
      makeResponse("<html>login</html>", undefined, { redirected: true }),
    );

    const ev = dispatchFetch(fetchListener, nav);
    await expect(ev.body()).resolves.toBe("<html>login</html>");
    await ev.waitUntilAll();

    expect(cache.get(nav)).toBeUndefined();
  });
  it("evicts navigation cache entries older than a day on activate", async () => {
    const { activateListener, cache } = loadFetchListener();
    const fresh = { method: "GET", url: "https://astt.app/", mode: "navigate" } as RequestStub;
    const stale = {
      method: "GET",
      url: "https://astt.app/history",
      mode: "navigate",
    } as RequestStub;
    const offline = { method: "GET", url: "https://astt.app/offline" } as RequestStub;
    await cache.put(fresh, makeResponse("<html>fresh</html>", undefined, { date: hoursAgo(1) }));
    await cache.put(stale, makeResponse("<html>stale</html>", undefined, { date: hoursAgo(48) }));
    await cache.put(offline, makeResponse("offline", undefined, { date: hoursAgo(48) }));

    await dispatchActivate(activateListener);

    expect(cache.get(fresh)).toBeDefined();
    expect(cache.get(stale)).toBeUndefined();
    // The last-resort fallback is exempt: it is only refreshed on install/activate.
    expect(cache.get(offline)).toBeDefined();
  });
});

describe("cached launch: show the last copy, then refresh behind it", () => {
  const HOME = "https://astt.app/";
  const TAB = "tab-1";
  const home = (cache?: string) =>
    ({ method: "GET", url: HOME, mode: "navigate", cache }) as RequestStub;
  /** A signed-in app page, which the proxy marks as able to refresh in place. */
  const appCopy = (body: string, date?: string) =>
    makeResponse(body, undefined, { refreshable: true, date });
  const launch = (fetchListener: FetchListener, clientId = TAB, request = home()) =>
    dispatchFetch(fetchListener, request, undefined, { clientId });
  const deferred = () => {
    let settle: (response: ResponseStub) => void = () => {};
    const promise = new Promise<ResponseStub>((resolve) => {
      settle = resolve;
    });
    return { promise, settle };
  };
  const macrotask = () => new Promise((resolve) => setTimeout(resolve, 0));

  it("serves a fresh cached page without waiting for a slow server", async () => {
    vi.useFakeTimers();
    try {
      const { fetchListener, networkFetch, cache } = loadFetchListener();
      await cache.put(home(), appCopy("<html>cached</html>", hoursAgo(1)));
      networkFetch.mockReturnValueOnce(new Promise(() => {}));

      const ev = launch(fetchListener);

      // No timer advanced: the cached copy must not wait on any timeout.
      await expect(ev.body()).resolves.toBe("<html>cached</html>");
    } finally {
      vi.useRealTimers();
    }
  });

  it("replaces the cached copy with the fresh render in the background", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    await cache.put(home(), appCopy("<html>cached</html>"));
    networkFetch.mockResolvedValueOnce(appCopy("<html>fresh</html>"));

    const ev = launch(fetchListener);
    await expect(ev.body()).resolves.toBe("<html>cached</html>");
    await ev.waitUntilAll();

    expect(cache.get(home())?.body).toBe("<html>fresh</html>");
  });

  it("waits for the server when the cached copy is older than a day", async () => {
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    await cache.put(home(), appCopy("<html>ancient</html>", hoursAgo(48)));
    networkFetch.mockResolvedValueOnce(appCopy("<html>fresh</html>"));

    const ev = launch(fetchListener);

    await expect(ev.body()).resolves.toBe("<html>fresh</html>");
  });

  it("asks the server first for a page that cannot refresh itself, such as the landing page", async () => {
    // The landing page reloads to apply a new language; a cached copy answered
    // first would show the old one, and nothing on that page would replace it.
    const { fetchListener, messageListener, networkFetch, cache } = loadFetchListener();
    await cache.put(home(), makeResponse("<html>landing, English</html>"));
    networkFetch.mockResolvedValueOnce(makeResponse("<html>landing, 繁體中文</html>"));

    const ev = launch(fetchListener);

    await expect(ev.body()).resolves.toBe("<html>landing, 繁體中文</html>");
    await ev.waitUntilAll();
    expect(actionsOf(pageAsks(messageListener, TAB))).toEqual([]);
  });

  it.each(["reload", "no-cache"])(
    "asks the server first when the user reloads (cache mode %s)",
    async (mode) => {
      const { fetchListener, networkFetch, cache } = loadFetchListener();
      await cache.put(home(), appCopy("<html>cached</html>"));
      networkFetch.mockResolvedValueOnce(appCopy("<html>fresh</html>"));

      const ev = launch(fetchListener, TAB, home(mode));

      await expect(ev.body()).resolves.toBe("<html>fresh</html>");
    },
  );

  it("asks the server first when the browser does not name the new window", async () => {
    // Before Safari 16 a navigation has no resultingClientId, so no page could be told.
    const { fetchListener, networkFetch, cache } = loadFetchListener();
    await cache.put(home(), appCopy("<html>cached</html>"));
    networkFetch.mockResolvedValueOnce(appCopy("<html>fresh</html>"));

    const ev = launch(fetchListener, "");

    await expect(ev.body()).resolves.toBe("<html>fresh</html>");
  });

  it("tells a page that asks after the fresh copy is stored to refresh", async () => {
    const { fetchListener, messageListener, networkFetch, cache } = loadFetchListener();
    await cache.put(home(), appCopy("<html>cached</html>"));
    networkFetch.mockResolvedValueOnce(appCopy("<html>fresh</html>"));

    const ev = launch(fetchListener);
    // The cached copy is answered first; the background refresh registers with it.
    await ev.body();
    await ev.waitUntilAll();
    const page = pageAsks(messageListener, TAB);

    expect(actionsOf(page)).toEqual(["refresh"]);
    // Answered once: asking again (a re-mounted listener) gets nothing.
    expect(actionsOf(pageAsks(messageListener, TAB))).toEqual([]);
  });

  it("tells a page that asks early to wait, then to refresh once the copy is stored", async () => {
    const { fetchListener, messageListener, networkFetch, cache } = loadFetchListener();
    await cache.put(home(), appCopy("<html>cached</html>"));
    const network = deferred();
    networkFetch.mockReturnValueOnce(network.promise);

    const ev = launch(fetchListener);
    await ev.body();
    const page = pageAsks(messageListener, TAB);
    expect(actionsOf(page)).toEqual(["wait"]);

    network.settle(appCopy("<html>fresh</html>"));
    await ev.waitUntilAll();

    expect(actionsOf(page)).toEqual(["wait", "refresh"]);
    expect(cache.get(home())?.body).toBe("<html>fresh</html>");
  });

  it("answers two tabs launched on the same page separately", async () => {
    const { fetchListener, messageListener, networkFetch, cache } = loadFetchListener();
    await cache.put(home(), appCopy("<html>cached</html>"));
    const first = deferred();
    const second = deferred();
    networkFetch.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const tab1 = launch(fetchListener, "tab-1");
    await tab1.body();
    const tab2 = launch(fetchListener, "tab-2");
    await tab2.body();
    const page1 = pageAsks(messageListener, "tab-1");
    const page2 = pageAsks(messageListener, "tab-2");

    first.settle(appCopy("<html>fresh 1</html>"));
    await tab1.waitUntilAll();
    second.settle(appCopy("<html>fresh 2</html>"));
    await tab2.waitUntilAll();

    expect(actionsOf(page1)).toEqual(["wait", "refresh"]);
    expect(actionsOf(page2)).toEqual(["wait", "refresh"]);
  });

  it("does not answer a page that was served straight from the network", async () => {
    const { fetchListener, messageListener, networkFetch } = loadFetchListener();
    networkFetch.mockResolvedValueOnce(appCopy("<html>fresh</html>"));

    const ev = launch(fetchListener);
    await expect(ev.body()).resolves.toBe("<html>fresh</html>");
    await ev.waitUntilAll();

    expect(actionsOf(pageAsks(messageListener, TAB))).toEqual([]);
  });

  it("drops the copy and reloads the page when the server now redirects", async () => {
    const { fetchListener, messageListener, networkFetch, cache } = loadFetchListener();
    await cache.put(home(), appCopy("<html>signed-in dashboard</html>"));
    networkFetch.mockResolvedValueOnce(
      makeResponse("", undefined, { status: 0, type: "opaqueredirect", ok: false }),
    );

    const ev = launch(fetchListener);
    await ev.body();
    await ev.waitUntilAll();

    expect(cache.get(home())).toBeUndefined();
    expect(actionsOf(pageAsks(messageListener, TAB))).toEqual(["reload"]);
  });

  it("does not reload into a redirected copy it failed to drop", async () => {
    // The reload would be answered with the same copy, and reload again: a loop.
    const { fetchListener, messageListener, networkFetch, cache } = loadFetchListener();
    await cache.put(home(), appCopy("<html>signed-in dashboard</html>"));
    cache.failNextDelete();
    networkFetch.mockResolvedValueOnce(
      makeResponse("", undefined, { status: 0, type: "opaqueredirect", ok: false }),
    );

    const ev = launch(fetchListener);
    await ev.body();
    await ev.waitUntilAll();

    expect(actionsOf(pageAsks(messageListener, TAB))).toEqual(["done"]);
  });

  it("keeps showing the copy when the device turns out to be offline", async () => {
    const { fetchListener, messageListener, networkFetch, cache } = loadFetchListener();
    await cache.put(home(), appCopy("<html>cached</html>"));
    networkFetch.mockRejectedValueOnce(new Error("offline"));

    const ev = launch(fetchListener);
    await ev.body();
    await ev.waitUntilAll();

    expect(cache.get(home())?.body).toBe("<html>cached</html>");
    expect(actionsOf(pageAsks(messageListener, TAB))).toEqual(["done"]);
  });

  it("keeps showing the copy when the server errors", async () => {
    const { fetchListener, messageListener, networkFetch, cache } = loadFetchListener();
    await cache.put(home(), appCopy("<html>cached</html>"));
    networkFetch.mockResolvedValueOnce(makeResponse("error", undefined, { status: 500 }));

    const ev = launch(fetchListener);
    await ev.body();
    await ev.waitUntilAll();

    expect(cache.get(home())?.body).toBe("<html>cached</html>");
    expect(actionsOf(pageAsks(messageListener, TAB))).toEqual(["done"]);
  });

  it("does not refresh into a copy it failed to store", async () => {
    // A refresh across a deploy becomes a full navigation; if the new build was
    // never stored, that navigation would land on the old copy again and loop.
    const { fetchListener, messageListener, networkFetch, cache } = loadFetchListener();
    await cache.put(home(), appCopy("<html>cached</html>"));
    cache.failNextPut();
    networkFetch.mockResolvedValueOnce(appCopy("<html>fresh</html>"));

    const ev = launch(fetchListener);
    await ev.body();
    await ev.waitUntilAll();

    expect(cache.get(home())?.body).toBe("<html>cached</html>");
    expect(actionsOf(pageAsks(messageListener, TAB))).toEqual(["done"]);
  });

  it("neither stores nor announces a fresh copy once a logout started meanwhile", async () => {
    const { fetchListener, messageListener, networkFetch, cache } = loadFetchListener();
    const login = { method: "GET", url: "https://astt.app/login", mode: "navigate" } as RequestStub;
    await cache.put(home(), appCopy("<html>old dashboard</html>"));
    const network = deferred();
    networkFetch
      .mockReturnValueOnce(network.promise)
      .mockResolvedValueOnce(makeResponse("<html>login</html>"));

    const homeEvent = launch(fetchListener);
    await expect(homeEvent.body()).resolves.toBe("<html>old dashboard</html>");
    await macrotask();
    const loginEvent = dispatchFetch(fetchListener, login);
    await loginEvent.waitUntilAll();

    network.settle(appCopy("<html>private dashboard</html>"));
    await homeEvent.waitUntilAll();

    expect(cache.get(home())).toBeUndefined();
    expect(actionsOf(pageAsks(messageListener, TAB))).toEqual(["done"]);
  });

  it("stops the indicator when the server hangs, yet still stores the late copy", async () => {
    vi.useFakeTimers();
    try {
      const { fetchListener, messageListener, networkFetch, cache } = loadFetchListener();
      await cache.put(home(), appCopy("<html>cached</html>"));
      const network = deferred();
      networkFetch.mockReturnValueOnce(network.promise);

      const ev = launch(fetchListener);
      await vi.advanceTimersByTimeAsync(0);
      const page = pageAsks(messageListener, TAB);
      await vi.advanceTimersByTimeAsync(15000);
      expect(actionsOf(page)).toEqual(["wait", "done"]);

      network.settle(appCopy("<html>late</html>"));
      await ev.waitUntilAll();

      expect(cache.get(home())?.body).toBe("<html>late</html>");
      expect(actionsOf(page)).toEqual(["wait", "done"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("purges cached pages and then confirms, so a page can reload into a fresh render", async () => {
    const { messageListener, cache } = loadFetchListener();
    const offline = { method: "GET", url: "https://astt.app/offline" } as RequestStub;
    await cache.put(home(), appCopy("<html>English dashboard</html>"));
    await cache.put(offline, makeResponse("offline"));
    const port = { postMessage: vi.fn() };
    const pending: Promise<unknown>[] = [];

    messageListener({
      data: "astt:purge-nav-cache",
      ports: [port],
      waitUntil: (promise) => pending.push(promise),
    });
    expect(port.postMessage).not.toHaveBeenCalled();
    await Promise.all(pending);

    expect(port.postMessage).toHaveBeenCalledWith("astt:nav-cache-purged");
    expect(cache.get(home())).toBeUndefined();
    expect(cache.get(offline)).toBeDefined();
  });

  it("still purges for a sender that does not wait for the reply", async () => {
    const { messageListener, cache } = loadFetchListener();
    await cache.put(home(), appCopy("<html>dashboard</html>"));
    const pending: Promise<unknown>[] = [];

    messageListener({
      data: "astt:purge-nav-cache",
      waitUntil: (promise) => pending.push(promise),
    });
    await Promise.all(pending);

    expect(cache.get(home())).toBeUndefined();
  });

  it("drops navigation caches from older worker versions on activate", async () => {
    const { activateListener, caches } = loadFetchListener();
    caches.keys.mockResolvedValueOnce(["astt-nav-v2", "astt-nav-v3", "astt-static-v1"] as never);

    await dispatchActivate(activateListener);

    expect(caches.delete).toHaveBeenCalledWith("astt-nav-v2");
    expect(caches.delete).not.toHaveBeenCalledWith("astt-nav-v3");
    expect(caches.delete).not.toHaveBeenCalledWith("astt-static-v1");
  });

  it("leaves unrelated messages to the page's other listeners", () => {
    expect(revalidationAction("astt:nav-cache-purged")).toBeNull();
    expect(revalidationAction(null)).toBeNull();
    expect(revalidationAction({ type: "other", state: "fresh" })).toBeNull();
    expect(revalidationAction({ type: "astt:nav-state", state: "unknown" })).toBeNull();
  });
});
