import { afterEach, expect, it, vi } from "vitest";
import { loadFeed, readFeed } from "@/components/stocks/event-feed";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("shares the pending request and the result only within the current feed version", async () => {
  const fetcher = vi.fn(async () => Response.json({ data: [] }));
  vi.stubGlobal("fetch", fetcher);
  const pending = loadFeed("first");
  expect(loadFeed("first")).toBe(pending);
  await pending;
  expect(readFeed("first")?.events).toEqual([]);
  await loadFeed("first");
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(readFeed("second")).toBeUndefined();
  await loadFeed("second");
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(readFeed("first")).toBeUndefined();
});

it("clears failed requests for retry, expires after one minute and rolls over at Taipei midnight", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-31T15:59:59Z"));
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockImplementation(async () => Response.json({ data: [] }));
  vi.stubGlobal("fetch", fetcher);
  await expect(loadFeed("retry")).rejects.toThrow();
  await loadFeed("retry");
  vi.advanceTimersByTime(1000);
  expect(readFeed("retry")).toBeUndefined();
  await loadFeed("retry");
  vi.advanceTimersByTime(60000);
  expect(readFeed("retry")).toBeUndefined();
  expect(fetcher).toHaveBeenCalledTimes(3);
});
