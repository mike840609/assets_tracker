import { beforeEach, describe, expect, it, vi } from "vitest";
import { getMarketFreshness } from "@/lib/services/market-freshness";
import {
  getStaleQuotes,
  PRICE_STALE_MS,
  needsQuoteRefresh,
  BACKGROUND_REFRESH_MS,
} from "@/lib/refresh-policy";

const db = vi.hoisted(() => ({
  holding: { findMany: vi.fn() },
  priceCache: { findMany: vi.fn() },
  exchangeRate: { aggregate: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));

describe("portfolio freshness", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.exchangeRate.aggregate.mockResolvedValue({ _max: { updatedAt: null } });
  });

  it("reports the latest successful holding quote even with a five-month-old quote and a missing price", async () => {
    db.holding.findMany.mockResolvedValue([{ symbol: "A" }, { symbol: "B" }, { symbol: "C" }]);
    const latest = new Date("2026-12-15T12:33:00Z");
    const old = new Date("2026-07-15T12:33:00Z");
    db.priceCache.findMany.mockResolvedValue([
      { symbol: "A", updatedAt: latest, quotedAt: old, delayMinutes: 20 },
      { symbol: "B", updatedAt: old, quotedAt: null, delayMinutes: null },
    ]);
    db.exchangeRate.aggregate.mockResolvedValue({ _max: { updatedAt: latest } });
    const result = await getMarketFreshness("owner", "TWD");
    expect(result.lastPriceUpdate).toBe(latest.toISOString());
    expect(result.quotes[0]).toMatchObject({ quotedAt: old.toISOString(), delayMinutes: 20 });
    expect(result.missing).toBe(1);
    expect(getStaleQuotes(result.quotes, latest.getTime())).toEqual([
      { symbol: "B", updatedAt: old.toISOString(), quotedAt: null, delayMinutes: null },
    ]);
    expect(result.lastExchangeRateUpdate).toBe(latest.toISOString());
    expect(db.holding.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          account: { userId: "owner", isActive: true },
          assetType: { not: "OTHER" },
          quantity: { gt: 0 },
        },
        distinct: ["symbol"],
      }),
    );
    expect(db.priceCache.findMany).toHaveBeenCalledWith({
      where: { symbol: { in: ["A", "B", "C"] } },
      select: { symbol: true, updatedAt: true, quotedAt: true, delayMinutes: true },
      orderBy: { updatedAt: "desc" },
    });
    expect(db.exchangeRate.aggregate).toHaveBeenCalledWith({
      where: { fromCurrency: "TWD" },
      _max: { updatedAt: true },
    });
  });

  it("does not use watchlist timestamps for an empty portfolio", async () => {
    db.holding.findMany.mockResolvedValue([]);
    await expect(getMarketFreshness("cash", "USD")).resolves.toEqual({
      lastPriceUpdate: null,
      quotes: [],
      lastExchangeRateUpdate: null,
      missing: 0,
    });
    expect(db.priceCache.findMany).not.toHaveBeenCalled();
  });

  it("does not invent an update time when all held prices are missing", async () => {
    db.holding.findMany.mockResolvedValue([{ symbol: "A" }]);
    db.priceCache.findMany.mockResolvedValue([]);
    expect(await getMarketFreshness("owner", "USD")).toMatchObject({
      lastPriceUpdate: null,
      quotes: [],
      missing: 1,
    });
  });

  it("ages individual quotes after 72 hours even without a navigation", () => {
    const quotes = [{ symbol: "A", updatedAt: "2026-11-30T00:00:00Z" }];
    const cutoff = Date.parse(quotes[0].updatedAt) + PRICE_STALE_MS;
    expect(getStaleQuotes(quotes, null)).toEqual([]);
    expect(getStaleQuotes(quotes, cutoff)).toEqual([]);
    expect(getStaleQuotes(quotes, cutoff + 1)).toEqual(quotes);
  });
});

describe("dashboard quote refresh", () => {
  it("uses each sync time, not the latest sync or the delayed trade time", () => {
    const now = Date.parse("2026-12-18T01:28:00Z");
    const recent = {
      updatedAt: new Date(now - BACKGROUND_REFRESH_MS + 1).toISOString(),
      quotedAt: "2026-12-18T01:03:00Z",
    };
    const due = { updatedAt: new Date(now - BACKGROUND_REFRESH_MS).toISOString() };
    expect(needsQuoteRefresh([recent], 0, now)).toBe(false);
    expect(needsQuoteRefresh([recent, due], 0, now)).toBe(true);
    expect(needsQuoteRefresh([recent], 1, now)).toBe(true);
    expect(needsQuoteRefresh([], 1, now)).toBe(true);
    expect(needsQuoteRefresh([], 0, now)).toBe(false);
  });
});
