import { beforeEach, describe, expect, it, vi } from "vitest";
import { getMarketFreshness } from "@/lib/services/market-freshness";

const db = vi.hoisted(() => ({
  holding: { findMany: vi.fn() },
  stockWatchItem: { findMany: vi.fn() },
  priceCache: { aggregate: vi.fn() },
  exchangeRate: { aggregate: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));

describe("portfolio freshness", () => {
  beforeEach(() => vi.clearAllMocks());
  it("uses the oldest quote across unique personal symbols and reports missing quotes", async () => {
    db.holding.findMany.mockResolvedValue([{ symbol: "A" }, { symbol: "B" }]);
    db.stockWatchItem.findMany.mockResolvedValue([{ symbol: "B" }, { symbol: "C" }]);
    db.priceCache.aggregate.mockResolvedValue({
      _min: { updatedAt: new Date("2026-01-02T21:30Z") },
      _count: 2,
    });
    db.exchangeRate.aggregate.mockResolvedValue({
      _max: { updatedAt: new Date("2026-01-02T22:00Z") },
    });
    await expect(getMarketFreshness("owner", "TWD")).resolves.toEqual({
      lastPriceUpdate: "2026-01-02T21:30:00.000Z",
      lastExchangeRateUpdate: "2026-01-02T22:00:00.000Z",
      missing: 1,
    });
    expect(db.holding.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { account: { userId: "owner" }, assetType: { not: "OTHER" } },
      }),
    );
    expect(db.stockWatchItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "owner" } }),
    );
    expect(db.priceCache.aggregate).toHaveBeenCalledWith({
      where: { symbol: { in: ["A", "B", "C"] } },
      _min: { updatedAt: true },
      _count: true,
    });
    expect(db.exchangeRate.aggregate).toHaveBeenCalledWith({
      where: { fromCurrency: "TWD" },
      _max: { updatedAt: true },
    });
  });
  it("does not use unrelated timestamps for an empty portfolio", async () => {
    db.holding.findMany.mockResolvedValue([]);
    db.stockWatchItem.findMany.mockResolvedValue([]);
    db.exchangeRate.aggregate.mockResolvedValue({ _max: { updatedAt: null } });
    await expect(getMarketFreshness("cash", "USD")).resolves.toEqual({
      lastPriceUpdate: null,
      lastExchangeRateUpdate: null,
      missing: 0,
    });
    expect(db.priceCache.aggregate).not.toHaveBeenCalled();
  });
});
