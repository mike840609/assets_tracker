import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";

export type MarketFreshness = Awaited<ReturnType<typeof getMarketFreshness>>;

// The watchlist has its own indicator. A refresh may update both lists, but
// only quotes for held symbols describe the value of this portfolio.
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
  // The global tag too: the cron settles expired options without a user tag.
  cacheTag("accounts", `accounts:${userId}`);
  cacheLife("minutes");
  const holdings = await prisma.holding.findMany({
    // Same set the refresh prices: open positions in active (unarchived) accounts.
    where: {
      account: { userId, isActive: true },
      assetType: { not: "OTHER" },
      quantity: { gt: 0 },
    },
    select: { symbol: true },
    distinct: ["symbol"],
  });
  return holdings.map(({ symbol }) => symbol);
}

async function getPortfolioPrices(userId: string) {
  const symbols = await getSymbols(userId);
  if (!symbols.length) return { lastPriceUpdate: null, quotes: [], missing: 0 };
  const quotes = await prisma.priceCache.findMany({
    where: { symbol: { in: symbols } },
    select: { symbol: true, updatedAt: true, quotedAt: true, delayMinutes: true },
    orderBy: { updatedAt: "desc" },
  });
  return {
    lastPriceUpdate: quotes[0]?.updatedAt.toISOString() ?? null,
    // The shared client clock can flag a quote that ages past 72h while open.
    quotes: quotes.map(({ symbol, updatedAt, quotedAt, delayMinutes }) => ({
      symbol,
      updatedAt: updatedAt.toISOString(),
      quotedAt: quotedAt?.toISOString() ?? null,
      delayMinutes,
    })),
    missing: symbols.length - quotes.length,
  };
}
