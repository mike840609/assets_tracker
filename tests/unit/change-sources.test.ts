import { describe, it, expect } from "vitest";
import { changeSources, snapshotValues } from "@/lib/change-sources";
import type { AccountWithValue, NetWorthSummary } from "@/lib/types";

const rate = (code: string) => ({ USD: 32, TWD: 1 })[code];
const opening = {
  a: { currency: "TWD", type: "ASSET", cash: 100, value: 400, positions: { USD: 10 } },
  b: { type: "LIABILITY", currency: "TWD", cash: 50, value: 50, positions: {} },
};
const summary = {
  netWorth: 520,
  baseCurrency: "TWD",
  accounts: [
    {
      id: "a",
      currency: "TWD",
      type: "ASSET",
      cashBalance: 140,
      totalValueInBaseCurrency: 540,
      holdings: [{ marketValue: 12.5, quoteCurrency: "USD" }],
    },
    {
      id: "b",
      currency: "TWD",
      type: "LIABILITY",
      cashBalance: 20,
      totalValueInBaseCurrency: 20,
      holdings: [],
    },
  ],
} as NetWorthSummary;

describe("snapshot sources", () => {
  it("values securities in their actual quote currency and counts debt reductions positively", () => {
    expect(changeSources(summary, 350, opening, rate)).toEqual({
      holdingChange: 80,
      cashChange: 40,
      debtChange: 30,
      fxChange: 20,
    });
  });
  it("keeps the native account total and aggregates quote buckets", () => {
    const a = summary.accounts[0];
    expect(
      snapshotValues({ ...a, totalValue: 940, holdings: [...a.holdings, ...a.holdings] }),
    ).toEqual({ currency: "TWD", type: "ASSET", cash: 140, value: 940, positions: { USD: 25 } });
  });
  it("skips a new account already included in the adjusted headline baseline", () => {
    expect(changeSources(summary, 380, { a: opening.a }, rate)).toEqual({
      holdingChange: 80,
      cashChange: 40,
      fxChange: 20,
    });
  });
  it("does not invent FX gains for legacy snapshots or removed accounts", () => {
    expect(
      changeSources(
        summary,
        350,
        { a: { currency: "TWD", value: 400 }, b: opening.b, lost: {} },
        rate,
      ),
    ).toEqual({ legacyChange: 140, debtChange: 30 });
    expect(changeSources(summary, 340, { ...opening, lost: {} }, rate)?.unclassified).toBe(30);
  });
  it("declines to attribute unknown rates, malformed entries or absent breakdown", () => {
    expect(changeSources(summary, 350, opening, () => undefined)).toBeNull();
    expect(changeSources(summary, 350, { a: null }, rate)).toBeNull();
    expect(changeSources(summary, 350, null, rate)).toBeNull();
  });
  it("omits position detail when prices are missing", () => {
    expect(
      snapshotValues({
        currency: "USD",
        totalValue: 5,
        holdings: [{ marketValue: null }],
      } as AccountWithValue),
    ).toEqual({ currency: "USD", value: 5 });
  });
});

it("does not turn a stale foreign cash valuation into a holdings loss", () => {
  const account = {
    ...summary.accounts[0],
    currency: "USD",
    cashBalance: 100,
    totalValueInBaseCurrency: 3000,
    holdings: [],
  };
  const prior = { a: { type: "ASSET", currency: "USD", value: 100, cash: 100, positions: {} } };
  expect(
    changeSources({ ...summary, netWorth: 3000, accounts: [account] }, 3000, prior, rate),
  ).toBeNull();
});

it("separates display rounding from FX on unchanged rates", () => {
  const account = {
    ...summary.accounts[0],
    cashBalance: 100.006,
    totalValueInBaseCurrency: 420.012,
    holdings: [{ ...summary.accounts[0].holdings[0], marketValue: 320.006 / 32 }],
  };
  const sources = changeSources(
    { ...summary, netWorth: 420.012, accounts: [account] },
    420,
    { a: opening.a },
    rate,
  );
  expect(sources).toEqual({ cashChange: 0.01, holdingChange: 0.01, rounding: -0.01 });
});
