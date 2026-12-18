import { afterAll, expect, it, vi } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const url = new URL(process.env.DATABASE_URL ?? "");
if (
  !["localhost", "127.0.0.1"].includes(url.hostname) ||
  !url.pathname.endsWith("_asset_tracker_test")
) {
  throw new Error("Quote tests require a local *_asset_tracker_test database");
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) });
const symbol = crypto.randomUUID().toUpperCase() + ".TW";

afterAll(async () => {
  await prisma.priceCache.deleteMany({ where: { symbol } });
  await prisma.$disconnect();
});

it("keeps Yahoo trade time separate from sync time and clears absent metadata on conflict", async () => {
  const quotedAt = new Date("2026-12-18T01:07:26Z");
  const price = { symbol, regularMarketPrice: 2150, currency: "TWD" };
  const quote = vi
    .fn()
    .mockResolvedValueOnce([{ ...price, regularMarketTime: quotedAt, exchangeDataDelayedBy: 20 }])
    .mockResolvedValueOnce([price]);
  vi.doMock("@/lib/prisma", () => ({ prisma }));
  vi.doMock("next/cache", () => ({ revalidateTag: vi.fn() }));
  vi.doMock("@/lib/services/yahoo-client", () => ({ getYahooClient: async () => ({ quote }) }));
  const { refreshPricesForStockSymbols } = await import("@/lib/services/price-service");
  const refresh = () => refreshPricesForStockSymbols([symbol], { force: true });
  const cached = () => prisma.priceCache.findUniqueOrThrow({ where: { symbol } });
  expect(await refresh()).toMatchObject({ updated: 1, changed: 1 });
  const initial = await cached();
  expect(initial).toMatchObject({ quotedAt, delayMinutes: 20 });
  expect(initial.updatedAt).not.toEqual(quotedAt);
  expect(await refresh()).toMatchObject({ updated: 1, changed: 0 });
  expect(await cached()).toMatchObject({ quotedAt: null, delayMinutes: null });
});
