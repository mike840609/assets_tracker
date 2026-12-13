import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  quote: vi.fn(),
  holdings: vi.fn(),
  stocks: vi.fn(),
  limited: vi.fn(),
}));
vi.mock("next/cache", () => ({ cacheLife: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { holding: { findMany: h.holdings }, stockWatchItem: { findMany: h.stocks } },
}));
vi.mock("@/lib/services/yahoo-client", () => ({
  getYahooClient: async () => ({ quote: h.quote }),
}));
vi.mock("@/lib/api-handler", () => ({
  withAuth:
    (handler: (req: Request, ctx: unknown, userId: string) => Promise<Response>) =>
    (req: Request, ctx: unknown) =>
      handler(req, ctx, "u"),
}));
vi.mock("@/lib/rate-limit", () => ({
  rateLimitCheckWithPrune: h.limited,
  rateLimitKeyForSubject: () => "key",
}));
vi.mock("@/lib/logger", () => ({ log: { error: vi.fn() } }));

import { getPortfolioEvents } from "@/lib/services/portfolio-events";
import { GET } from "@/app/api/portfolio-events/route";

describe("portfolio events", () => {
  const now = new Date("2026-12-31T16:00:00Z"); // Jan 1 in Taipei
  const request = new Request("http://unit.test/api/portfolio-events");
  beforeEach(() => {
    vi.resetAllMocks();
    h.holdings.mockResolvedValue([{ symbol: "AAPL" }, { symbol: "aapl" }]);
    h.stocks.mockResolvedValue([{ symbol: "AAPL" }, { symbol: "MSFT" }]);
    h.quote.mockResolvedValue([]);
  });
  it("scopes both reads to the signed-in user and quotes a symbol only once", async () => {
    const response = await GET(request, undefined);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [] });
    expect(h.holdings).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          account: { userId: "u", isActive: true, type: "ASSET" },
          quantity: { gt: 0 },
          assetType: { in: ["STOCK", "ETF"] },
        },
      }),
    );
    expect(h.stocks).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "u" } }));
    expect(h.quote.mock.calls.map((args) => args[0])).toEqual([["AAPL", "MSFT"]]);
  });
  it("sorts by Taiwan day and keeps both events for one stock, including day 30", async () => {
    h.quote.mockResolvedValue([
      {
        symbol: "AAPL",
        exchange: "NMS",
        earningsCallTimestampStart: new Date("2027-01-29T22:00Z"),
        isEarningsDateEstimate: true,
        dividendDate: new Date("2027-01-05"),
      },
      {
        symbol: "MSFT",
        exchange: "NMS",
        earningsTimestamp: new Date("2027-01-01"),
        dividendDate: new Date("2027-01-31"),
      },
    ]);
    expect(await getPortfolioEvents("u", now)).toEqual([
      {
        symbol: "MSFT",
        kind: "earnings",
        date: "2027-01-01",
        session: "UNKNOWN",
        isEstimate: false,
      },
      { symbol: "AAPL", kind: "dividend", date: "2027-01-05" },
      { symbol: "AAPL", kind: "earnings", date: "2027-01-30", session: "AMC", isEstimate: true },
    ]);
  });
  it("excludes past and unknown symbols, and does not apply US sessions to other exchanges", async () => {
    h.holdings.mockResolvedValue([{ symbol: "2330.TW" }]);
    h.quote.mockResolvedValue([
      { symbol: "MSFT", exchange: "NMS", earningsTimestamp: new Date("2026-12-31") },
      { symbol: "AAPL", exchange: "NMS" },
      { symbol: "OTHER", exchange: "NMS", earningsTimestamp: new Date("2027-01-05") },
      {
        symbol: "2330.TW",
        exchange: "TAI",
        earningsTimestamp: new Date("2027-01-03"),
        dividendDate: new Date("2027-01-10"),
      },
    ]);
    expect(await getPortfolioEvents("u", now)).toEqual([
      { symbol: "2330.TW", kind: "dividend", date: "2027-01-10" },
    ]);
  });
  it("skips the provider for an empty portfolio", async () => {
    h.holdings.mockResolvedValue([]);
    h.stocks.mockResolvedValue([]);
    expect(await getPortfolioEvents("u", now)).toEqual([]);
    expect(h.quote).not.toHaveBeenCalled();
  });
  it("limits quote batch sizes", async () => {
    h.holdings.mockResolvedValue(Array.from({ length: 51 }, (_, i) => ({ symbol: "SYM" + i })));
    await getPortfolioEvents("u", now);
    expect(h.quote.mock.calls.map((args) => args[0].length)).toEqual([50, 3]);
  });
  it("does not query accounts when rate limited", async () => {
    h.limited.mockReturnValueOnce(new Response(null, { status: 429 }));
    expect((await GET(request, undefined)).status).toBe(429);
    expect(h.holdings).not.toHaveBeenCalled();
  });
  it("distinguishes provider errors from empty results", async () => {
    h.quote.mockRejectedValue(new Error("offline"));
    expect((await GET(request, undefined)).status).toBe(503);
  });
});
