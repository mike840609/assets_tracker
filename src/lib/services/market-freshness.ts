import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";

// Match the refresh universe. A recent write for someone else's symbol says
// nothing about this portfolio. Report the oldest available quote conservatively.
export async function getMarketFreshness(userId: string, baseCurrency: string) {
  const [prices, rates] = await Promise.all([
    getPortfolioPrices(userId),
    prisma.exchangeRate.aggregate({
      where: { fromCurrency: baseCurrency },
      _max: { updatedAt: true },
    }),
  ]);
  return { ...prices, lastExchangeRateUpdate: rates._max.updatedAt?.toISOString() ?? null };
}

// Cache membership, not timestamps. Even a refresh with unchanged prices
// can advance the persisted quote times without expiring the prices tag.
async function getSymbols(userId: string) {
  "use cache";
  cacheTag(`accounts:${userId}`, `stocks:${userId}`);
  cacheLife("minutes");
  const [holdings, stocks] = await Promise.all([
    prisma.holding.findMany({
      where: { account: { userId }, assetType: { not: "OTHER" } },
      select: { symbol: true },
      distinct: ["symbol"],
    }),
    prisma.stockWatchItem.findMany({
      where: { userId },
      select: { symbol: true },
      distinct: ["symbol"],
    }),
  ]);
  return [...new Set([...holdings, ...stocks].map((item) => item.symbol))];
}

async function getPortfolioPrices(userId: string) {
  const symbols = await getSymbols(userId);
  if (!symbols.length) return { lastPriceUpdate: null, missing: 0 };
  const quotes = await prisma.priceCache.aggregate({
    where: { symbol: { in: symbols } },
    _min: { updatedAt: true },
    _count: true,
  });
  return {
    lastPriceUpdate: quotes._min.updatedAt?.toISOString() ?? null,
    missing: symbols.length - quotes._count,
  };
}
