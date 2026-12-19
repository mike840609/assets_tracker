import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => ({
  dueRules: [] as Array<Record<string, unknown>>,
  rates: new Map<string, number>(),
  prices: [] as Array<{ symbol: string; price: number; currency: string; updatedAt: Date }>,
  warns: [] as Array<{ event: string; data?: Record<string, unknown> }>,
  existingHoldingCurrency: null as string | null,
  transactionalHoldingCurrency: "USD",
  upserts: [] as Array<Record<string, unknown>>,
  createManyCalls: [] as Array<{ data: Array<Record<string, unknown>> }>,
  holdingUpdates: [] as Array<{ where: unknown; data: { quantity: { increment: unknown } } }>,
  accountUpdates: [] as Array<{ where: unknown; data: { cashBalance: { decrement: unknown } } }>,
  ruleUpdates: [] as Array<{ where: unknown; data: Record<string, unknown> }>,
  createManyCount: null as number | null,
  reservationCount: 1,
}));

vi.mock("@/lib/logger", () => ({
  log: {
    info: () => {},
    warn: (event: string, data?: Record<string, unknown>) => {
      h.warns.push({ event, data });
    },
    error: () => {},
    debug: () => {},
  },
}));

// Keep resolveRate real (pure); the service now reads rates straight from the
// DB (prisma.exchangeRate.findMany), so no data-loader override is needed.
vi.mock("@/lib/services/exchange-rate-service", async (importActual) => {
  const actual = await importActual<typeof import("@/lib/services/exchange-rate-service")>();
  return { ...actual };
});

// The service now reads PriceCache directly; fetch* are the new-symbol fallback.
vi.mock("@/lib/services/price-service", () => ({
  fetchStockPrices: vi.fn(async () => new Map()),
  fetchCryptoPrices: vi.fn(async () => new Map()),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    recurringInvestment: {
      findMany: vi.fn(async () => h.dueRules),
      update: vi.fn(async (args: { where: unknown; data: Record<string, unknown> }) => {
        h.ruleUpdates.push(args);
        return {};
      }),
      updateMany: vi.fn(async (args: { where: unknown; data: Record<string, unknown> }) => {
        h.ruleUpdates.push(args);
        return { count: h.reservationCount };
      }),
    },
    exchangeRate: {
      findMany: vi.fn(async () =>
        [...h.rates].map(([key, rate]) => {
          const [fromCurrency, toCurrency] = key.split("_");
          return { fromCurrency, toCurrency, rate };
        }),
      ),
    },
    priceCache: {
      findUnique: vi.fn(async (args: { where: { symbol: string } }) => {
        const p = h.prices.find((x) => x.symbol === args.where.symbol);
        return p ? { price: p.price, currency: p.currency, updatedAt: p.updatedAt } : null;
      }),
      upsert: vi.fn(async () => ({})),
    },
    holding: {
      findUnique: vi.fn(async () =>
        h.existingHoldingCurrency ? { currency: h.existingHoldingCurrency } : null,
      ),
      upsert: vi.fn(async (args: Record<string, unknown>) => {
        h.upserts.push(args);
        return { id: "holding1", currency: h.transactionalHoldingCurrency };
      }),
      update: vi.fn(
        async (args: { where: unknown; data: { quantity: { increment: unknown } } }) => {
          h.holdingUpdates.push(args);
          return {};
        },
      ),
    },
    account: {
      update: vi.fn(
        async (args: { where: unknown; data: { cashBalance: { decrement: unknown } } }) => {
          h.accountUpdates.push(args);
          return {};
        },
      ),
    },
    holdingTransaction: {
      createMany: vi.fn(async (args: { data: Array<Record<string, unknown>> }) => {
        h.createManyCalls.push(args);
        return { count: h.createManyCount ?? args.data.length };
      }),
    },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
      const { prisma } = await import("@/lib/prisma");
      const before = {
        upserts: h.upserts.length,
        createManyCalls: h.createManyCalls.length,
        holdingUpdates: h.holdingUpdates.length,
        accountUpdates: h.accountUpdates.length,
        ruleUpdates: h.ruleUpdates.length,
      };
      try {
        return await fn(prisma);
      } catch (error) {
        h.upserts.length = before.upserts;
        h.createManyCalls.length = before.createManyCalls;
        h.holdingUpdates.length = before.holdingUpdates;
        h.accountUpdates.length = before.accountUpdates;
        h.ruleUpdates.length = before.ruleUpdates;
        throw error;
      }
    }),
  },
}));

import { materializeDueInvestments } from "@/lib/services/recurring-investment-service";
import { DCA_PRICE_MAX_AGE_MS } from "@/lib/refresh-policy";

const iso = (date: Date) => date.toISOString().slice(0, 10);

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);

/** The clock every rule below is materialized against. */
const NOW = d("2026-06-14");
const HOUR_MS = 60 * 60 * 1000;

/** A PriceCache row this morning's cron refreshed — inside the DCA window. */
const freshPrice = () => ({
  symbol: "NVDA",
  price: 200,
  currency: "USD",
  updatedAt: new Date(NOW.getTime() - 6 * HOUR_MS),
});

/** A PriceCache row the cron failed to refresh for more than two days. */
const stalePrice = () => ({
  ...freshPrice(),
  updatedAt: new Date(NOW.getTime() - DCA_PRICE_MAX_AGE_MS - HOUR_MS),
});

function rule(over: Record<string, unknown> = {}) {
  return {
    id: "r1",
    accountId: "acc1",
    symbol: "NVDA",
    name: "NVIDIA",
    assetType: "STOCK",
    holdingCurrency: "USD",
    amount: 1000,
    frequency: "MONTHLY",
    note: null,
    startDate: d("2026-06-10"),
    endDate: null,
    nextRunDate: d("2026-06-10"),
    account: { currency: "USD", isActive: true },
    ...over,
  };
}

describe("materializeDueInvestments", () => {
  beforeEach(() => {
    h.dueRules = [];
    h.rates = new Map();
    h.prices = [freshPrice()];
    h.warns = [];
    h.existingHoldingCurrency = null;
    h.transactionalHoldingCurrency = "USD";
    h.upserts = [];
    h.createManyCalls = [];
    h.holdingUpdates = [];
    h.accountUpdates = [];
    h.ruleUpdates = [];
    h.createManyCount = null;
    h.reservationCount = 1;
  });

  it("buys amount÷price shares and debits cash (same currency)", async () => {
    h.dueRules = [rule()];
    const result = await materializeDueInvestments(d("2026-06-14"));

    expect(result).toEqual({ created: 1, rulesProcessed: 1 });
    // 1000 / 200 = 5 shares
    expect(Number(h.createManyCalls[0].data[0].quantity)).toBe(5);
    expect(Number(h.createManyCalls[0].data[0].unitPrice)).toBe(200);
    expect(h.createManyCalls[0].data[0].type).toBe("BUY");
    expect(Number(h.holdingUpdates[0].data.quantity.increment)).toBe(5);
    expect(Number(h.accountUpdates[0].data.cashBalance.decrement)).toBe(1000);
    // Durable provenance (survives rule deletion) plus the exact cash removed,
    // so deleting or resizing this buy later reverses the real amount.
    expect(h.createManyCalls[0].data[0].materializedAt).toEqual(d("2026-06-14"));
    expect(Number(h.createManyCalls[0].data[0].cashDebit)).toBe(1000);
  });

  it("scales shares + cash by occurrence count on catch-up", async () => {
    // Monthly rule due since April → June 10, 14 occurrences: Apr/May/Jun.
    h.dueRules = [rule({ startDate: d("2026-04-10"), nextRunDate: d("2026-04-10") })];
    const result = await materializeDueInvestments(d("2026-06-14"));

    expect(result.created).toBe(3);
    expect(h.createManyCalls[0].data).toHaveLength(3);
    expect(Number(h.holdingUpdates[0].data.quantity.increment)).toBe(15); // 5 * 3
    expect(Number(h.accountUpdates[0].data.cashBalance.decrement)).toBe(3000); // 1000 * 3
    // The debit is rule.amount x count, so each row records rule.amount.
    expect(h.createManyCalls[0].data.map((row) => Number(row.cashDebit))).toEqual([
      1000, 1000, 1000,
    ]);
  });

  it("posts nothing for an archived account but still advances its schedule", async () => {
    const { prisma } = await import("@/lib/prisma");
    vi.mocked(prisma.priceCache.findUnique).mockClear();
    const updatedAt = d("2026-06-01");
    h.dueRules = [rule({ updatedAt, account: { currency: "USD", isActive: false } })];

    const result = await materializeDueInvestments(d("2026-06-14"));

    expect(result).toEqual({ created: 0, rulesProcessed: 1 });
    expect(h.createManyCalls).toEqual([]);
    expect(h.upserts).toEqual([]);
    expect(h.holdingUpdates).toEqual([]);
    expect(h.accountUpdates).toEqual([]);
    // No price lookup for a buy that will not happen.
    expect(vi.mocked(prisma.priceCache.findUnique)).not.toHaveBeenCalled();
    expect(iso(h.ruleUpdates[0].data.nextRunDate as Date)).toBe("2026-07-10");
    // The rule itself stays enabled, so unarchiving resumes it.
    expect(h.ruleUpdates[0].data.isActive).toBe(true);
    // Guarded like every other advance: a rule edited meanwhile loses the CAS.
    expect(h.ruleUpdates[0].where).toEqual({
      id: "r1",
      isActive: true,
      nextRunDate: d("2026-06-10"),
      updatedAt,
    });
  });

  it("still ends a rule past its end date while the account is archived", async () => {
    h.dueRules = [
      rule({ endDate: d("2026-06-30"), account: { currency: "USD", isActive: false } }),
    ];

    await materializeDueInvestments(d("2026-06-14"));

    expect(h.createManyCalls).toEqual([]);
    expect(h.ruleUpdates[0].data.isActive).toBe(false);
  });

  it("does not back-fill the periods an account spent archived", async () => {
    // Archived since April: three monthly buys came due and were skipped.
    h.dueRules = [
      rule({
        startDate: d("2026-04-10"),
        nextRunDate: d("2026-04-10"),
        account: { currency: "USD", isActive: false },
      }),
    ];

    await materializeDueInvestments(d("2026-06-14"));

    expect(h.createManyCalls).toEqual([]);
    expect(h.accountUpdates).toEqual([]);
    // Unarchiving after this run resumes at the next date, July 10.
    expect(iso(h.ruleUpdates[0].data.nextRunDate as Date)).toBe("2026-07-10");
  });

  it("converts the amount when account and price currencies differ", async () => {
    // Account in TWD, NVDA priced in USD. 30000 TWD * (USD per TWD) ÷ price.
    h.rates = new Map([["USD_TWD", 30]]); // resolveRate(TWD→USD) = 1/30
    h.prices = [freshPrice()];
    h.dueRules = [rule({ amount: 30000, account: { currency: "TWD", isActive: true } })];

    await materializeDueInvestments(d("2026-06-14"));

    // 30000 TWD → 1000 USD → 1000/200 = 5 shares (approx: the 1/30 FX rate is a
    // JS float, and the stored quantity is Decimal(18,8), so this is precise to
    // well beyond display granularity).
    expect(Number(h.createManyCalls[0].data[0].quantity)).toBeCloseTo(5, 6);
    // Cash debited in the account's own currency (TWD), not converted.
    expect(Number(h.accountUpdates[0].data.cashBalance.decrement)).toBe(30000);
    // cashDebit records that same account-currency amount, so reversing it
    // never has to re-run this conversion at a later day's rate.
    expect(Number(h.createManyCalls[0].data[0].cashDebit)).toBe(30000);
  });

  it("auto-creates the holding with the resolved price currency", async () => {
    h.dueRules = [rule()];
    await materializeDueInvestments(d("2026-06-14"));

    const create = (h.upserts[0].create as Record<string, unknown>) ?? {};
    expect(create.symbol).toBe("NVDA");
    expect(create.assetType).toBe("STOCK");
    expect(create.currency).toBe("USD");
    expect(Number(create.quantity)).toBe(0);
  });

  it("skips (no writes, no advance) when no price is available", async () => {
    h.prices = [];
    h.dueRules = [rule()];
    const result = await materializeDueInvestments(d("2026-06-14"));

    expect(result.created).toBe(0);
    expect(h.createManyCalls).toHaveLength(0);
    expect(h.accountUpdates).toHaveLength(0);
    expect(h.ruleUpdates).toHaveLength(0); // nextRunDate untouched → retries next run
  });

  it("refetches and buys at the live price when the cached price is stale", async () => {
    // A partial price-refresh failure leaves yesterday's (or older) price in
    // PriceCache; pricing the buy with it mints a permanently wrong share count.
    const { fetchStockPrices } = await import("@/lib/services/price-service");
    const { prisma } = await import("@/lib/prisma");
    vi.mocked(prisma.priceCache.upsert).mockClear();
    vi.mocked(fetchStockPrices).mockResolvedValueOnce(
      new Map([["NVDA", { price: 250, currency: "USD", quotedAt: NOW, delayMinutes: 0 }]]),
    );
    h.prices = [stalePrice()];
    h.dueRules = [rule()];

    const result = await materializeDueInvestments(NOW);

    expect(result).toEqual({ created: 1, rulesProcessed: 1 });
    expect(Number(h.createManyCalls[0].data[0].unitPrice)).toBe(250);
    expect(Number(h.createManyCalls[0].data[0].quantity)).toBe(4); // 1000 / 250
    expect(vi.mocked(prisma.priceCache.upsert)).toHaveBeenCalledTimes(1);
    expect(h.warns.map((w) => w.event)).toContain("cron.investment.stale_price");
  });

  it("skips (no writes, no advance) when a stale price cannot be refetched", async () => {
    h.prices = [stalePrice()]; // fetchStockPrices resolves to an empty map
    h.dueRules = [rule()];

    const result = await materializeDueInvestments(NOW);

    expect(result).toEqual({ created: 0, rulesProcessed: 1 });
    expect(h.createManyCalls).toHaveLength(0);
    expect(h.holdingUpdates).toHaveLength(0);
    expect(h.accountUpdates).toHaveLength(0);
    expect(h.ruleUpdates).toHaveLength(0); // nextRunDate untouched → retries next run
    expect(h.warns.map((w) => w.event)).toEqual([
      "cron.investment.stale_price",
      "cron.investment.skip_no_price",
    ]);
  });

  it("uses the cached price without refetching while it is inside the window", async () => {
    const { fetchStockPrices } = await import("@/lib/services/price-service");
    vi.mocked(fetchStockPrices).mockClear();
    h.prices = [
      { ...freshPrice(), updatedAt: new Date(NOW.getTime() - DCA_PRICE_MAX_AGE_MS + 1000) },
    ];
    h.dueRules = [rule()];

    const result = await materializeDueInvestments(NOW);

    expect(result).toEqual({ created: 1, rulesProcessed: 1 });
    expect(Number(h.createManyCalls[0].data[0].unitPrice)).toBe(200);
    expect(vi.mocked(fetchStockPrices)).not.toHaveBeenCalled();
    expect(h.warns).toHaveLength(0);
  });

  it("skips (no writes, no advance) when the cross-currency rate is unresolvable", async () => {
    // TWD account buying a USD-priced stock, but the rate map is empty.
    h.rates = new Map();
    h.prices = [freshPrice()];
    h.dueRules = [rule({ amount: 30000, account: { currency: "TWD", isActive: true } })];
    const result = await materializeDueInvestments(d("2026-06-14"));

    // Must NOT fall back to rate 1 (which would mint ~150 shares instead of ~5).
    expect(result.created).toBe(0);
    expect(h.createManyCalls).toHaveLength(0);
    expect(h.accountUpdates).toHaveLength(0);
    expect(h.ruleUpdates).toHaveLength(0); // nextRunDate untouched → retries next run
  });

  it("skips (no writes, no advance) when the holding and price currencies differ", async () => {
    h.existingHoldingCurrency = "TWD";
    h.dueRules = [rule()];

    const result = await materializeDueInvestments(d("2026-06-14"));

    expect(result).toEqual({ created: 0, rulesProcessed: 1 });
    expect(h.upserts).toHaveLength(0);
    expect(h.createManyCalls).toHaveLength(0);
    expect(h.holdingUpdates).toHaveLength(0);
    expect(h.accountUpdates).toHaveLength(0);
    expect(h.ruleUpdates).toHaveLength(0); // nextRunDate untouched → retries after data is fixed
  });

  it("rolls back when a concurrent holding has a different currency", async () => {
    h.existingHoldingCurrency = null;
    h.transactionalHoldingCurrency = "TWD";
    h.dueRules = [rule()];

    const result = await materializeDueInvestments(d("2026-06-14"));

    expect(result).toEqual({ created: 0, rulesProcessed: 1 });
    expect(h.upserts).toHaveLength(0);
    expect(h.createManyCalls).toHaveLength(0);
    expect(h.holdingUpdates).toHaveLength(0);
    expect(h.accountUpdates).toHaveLength(0);
    expect(h.ruleUpdates).toHaveLength(0); // nextRunDate untouched → retries after data is fixed
  });

  it("increments by inserted count, not occurrence count, on idempotent skip", async () => {
    h.dueRules = [rule({ startDate: d("2026-04-10"), nextRunDate: d("2026-04-10") })];
    h.createManyCount = 1; // one occurrence already existed
    const result = await materializeDueInvestments(d("2026-06-14"));

    expect(result.created).toBe(1);
    expect(Number(h.holdingUpdates[0].data.quantity.increment)).toBe(5); // 5 * 1
    expect(Number(h.accountUpdates[0].data.cashBalance.decrement)).toBe(1000);
    // Per-row cashDebit is the per-occurrence amount, never the scaled total.
    expect(h.createManyCalls[0].data.every((row) => Number(row.cashDebit) === 1000)).toBe(true);
  });

  it("does not create a holding or reactivate a rule disabled after price resolution", async () => {
    h.dueRules = [
      rule({
        updatedAt: new Date("2026-06-01T01:00:00.000Z"),
      }),
    ];
    // The user's disable won while DCA was awaiting price/holding reads.
    h.reservationCount = 0;

    const result = await materializeDueInvestments(d("2026-06-14"));

    expect(result).toEqual({ created: 0, rulesProcessed: 1 });
    expect(h.upserts).toHaveLength(0);
    expect(h.createManyCalls).toHaveLength(0);
    expect(h.holdingUpdates).toHaveLength(0);
    expect(h.accountUpdates).toHaveLength(0);
    expect(h.ruleUpdates).toHaveLength(1);
  });

  it("does not buy with an amount changed while DCA awaited price resolution", async () => {
    h.dueRules = [
      rule({
        amount: 1000,
        updatedAt: new Date("2026-06-01T01:00:00.000Z"),
      }),
    ];
    // A concurrent PATCH changed amount (and therefore updatedAt).
    h.reservationCount = 0;

    const result = await materializeDueInvestments(d("2026-06-14"));

    expect(result).toEqual({ created: 0, rulesProcessed: 1 });
    expect(h.upserts).toHaveLength(0);
    expect(h.createManyCalls).toHaveLength(0);
    expect(h.holdingUpdates).toHaveLength(0);
    expect(h.accountUpdates).toHaveLength(0);
    expect(h.ruleUpdates).toHaveLength(1);
  });
});

describe("materializeDueInvestments — cutoff & filtering", () => {
  it("materializes only the given ruleId when provided", async () => {
    const { prisma } = await import("@/lib/prisma");
    await materializeDueInvestments(d("2026-06-14"), "rule-7");

    expect(vi.mocked(prisma.recurringInvestment.findMany)).toHaveBeenCalledWith({
      where: {
        isActive: true,
        nextRunDate: { lte: d("2026-06-14") },
        account: { user: { demoWorkspace: null } },
        id: "rule-7",
      },
      include: { account: { select: { currency: true, isActive: true } } },
    });
  });

  it("uses the Taiwan calendar day as the due cutoff", async () => {
    const { prisma } = await import("@/lib/prisma");
    await materializeDueInvestments(new Date("2026-07-19T21:30:00.000Z"));

    const where = vi.mocked(prisma.recurringInvestment.findMany).mock.lastCall?.[0]?.where as {
      nextRunDate: { lte: Date };
    };
    // 21:30 UTC Jul 19 is already Jul 20 in Taipei.
    expect(where.nextRunDate.lte.toISOString()).toBe("2026-07-20T00:00:00.000Z");
  });
});
