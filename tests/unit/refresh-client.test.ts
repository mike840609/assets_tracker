import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("refreshMarketData", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal("window", { dispatchEvent: vi.fn() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns error instead of an updated/fresh outcome for a total price refresh failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          data: {
            prices: { updated: 0, changed: 0, outcome: "total_failure", fetchFailed: true },
            rates: { updated: 0, changed: 0, fetchFailed: false },
          },
        }),
      ),
    );
    const { refreshMarketData } = await import("@/lib/refresh-client");

    await expect(refreshMarketData()).resolves.toEqual({ status: "error" });
  });

  it.each(["partial_success", "total_failure"])(
    "keeps a watchlist-only %s separate from holdings",
    async (outcome) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          Response.json({
            data: {
              prices: {
                updated: outcome === "total_failure" ? 0 : 1,
                failed: 1,
                failedHoldings: 0,
                outcome,
              },
              rates: { updated: 0 },
            },
          }),
        ),
      );
      const { refreshMarketData } = await import("@/lib/refresh-client");
      const result = await refreshMarketData();
      expect(result).toMatchObject({
        status: outcome === "total_failure" ? "error" : "updated",
        failedHoldings: 0,
      });
    },
  );

  it.each([2, undefined])(
    "retains partial refresh counts (%s) without treating unchanged prices as failures",
    async (failed) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          Response.json({
            data: {
              prices: {
                updated: 3,
                changed: 0,
                failed,
                outcome: "partial_success",
                skippedFresh: 4,
              },
              rates: { updated: 0, changed: 0, fetchFailed: true },
            },
          }),
        ),
      );
      const { refreshMarketData } = await import("@/lib/refresh-client");
      await expect(refreshMarketData()).resolves.toMatchObject({
        status: "updated",
        prices: 3,
        failed: failed ?? null,
        changed: 0,
        ratesFetchFailed: true,
      });
    },
  );

  it("does not claim successful quotes when another refresh owns the claims", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          data: {
            prices: { outcome: "deferred", updated: 0, retryAfterSeconds: 20 },
            rates: { updated: 0 },
          },
        }),
      ),
    );
    const { refreshMarketData } = await import("@/lib/refresh-client");
    await expect(refreshMarketData()).resolves.toEqual({
      status: "cooldown",
      retryAfterSeconds: 20,
    });
  });
});
