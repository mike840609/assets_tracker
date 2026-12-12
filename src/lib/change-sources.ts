import type { AccountWithValue, NetWorthSummary } from "./types";

export type ChangeSources = Partial<
  Record<
    | "cashChange"
    | "holdingChange"
    | "debtChange"
    | "fxChange"
    | "legacyChange"
    | "unclassified"
    | "rounding",
    number
  >
>;

export function snapshotValues(account: AccountWithValue) {
  const { totalValue: value, currency, cashBalance: cash, type } = account;
  if (!Array.isArray(account.holdings) || !Number.isFinite(cash)) return { value, currency };
  const positions = new Map<string, number>();
  for (const holding of account.holdings) {
    // A missing quote is excluded from the headline. Don't later present the
    // first available price as a measured gain on that position.
    if (holding.marketValue === null || !holding.quoteCurrency) return { value, currency };
    const code = holding.quoteCurrency;
    positions.set(code, (positions.get(code) ?? 0) + holding.marketValue);
  }
  return { value, currency, cash, type, positions: Object.fromEntries(positions) };
}

function record(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}
function numeric(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

// Revalue opening positions at current FX first. This assigns the interaction
// between FX and quantity/price moves to the position change. The headline
// baseline already excludes new accounts, so skip those on both sides.
export function changeSources(
  summary: NetWorthSummary,
  baseline: number,
  breakdown: unknown,
  rate: (currency: string) => number | undefined,
): ChangeSources | null {
  if (!record(breakdown) || !Object.keys(breakdown).length || summary.unresolvedRatePairs?.length)
    return null;
  const result: ChangeSources = {};
  let complete = true;
  let foreign = false;
  const remaining = new Set(Object.keys(breakdown));
  for (const account of summary.accounts) {
    if (!remaining.delete(account.id)) continue;
    const prior = breakdown[account.id];
    if (
      !record(prior) ||
      !numeric(prior.value) ||
      prior.currency !== account.currency ||
      (prior.type !== undefined && prior.type !== account.type)
    )
      return null;
    const fx = rate(account.currency);
    if (account.currency !== summary.baseCurrency) foreign = true;
    if (!fx || fx <= 0 || !Number.isFinite(fx)) return null;
    // Summary and FX caches can refresh independently. Reprice the current
    // positions first so a stale valuation cannot masquerade as a trade.
    let currentHoldings = 0;
    for (const holding of account.holdings) {
      if (holding.marketValue === null) continue;
      if (!holding.quoteCurrency) return null;
      const conversion = rate(holding.quoteCurrency);
      if (!numeric(conversion) || conversion <= 0) return null;
      currentHoldings += holding.marketValue * conversion;
    }
    const repriced = account.cashBalance * fx + currentHoldings;
    if (!numeric(repriced) || Math.abs(repriced - account.totalValueInBaseCurrency) > 0.000001)
      return null;
    const debt = account.type === "LIABILITY";
    if (
      !numeric(prior.cash) ||
      !record(prior.positions) ||
      account.holdings.some((h) => h.marketValue === null)
    ) {
      complete = false;
      const change = account.totalValueInBaseCurrency - prior.value * fx;
      const key = debt ? "debtChange" : "legacyChange";
      result[key] = (result[key] ?? 0) + (debt ? -change : change);
      continue;
    }
    let openingHoldings = 0;
    for (const [currency, value] of Object.entries(prior.positions)) {
      const conversion = rate(currency);
      if (currency !== summary.baseCurrency) foreign = true;
      if (!numeric(value) || !conversion || conversion <= 0 || !Number.isFinite(conversion))
        return null;
      openingHoldings += value * conversion;
    }
    const cash = (account.cashBalance - prior.cash) * fx;
    const holdings = currentHoldings - openingHoldings;
    if (debt) result.debtChange = (result.debtChange ?? 0) - cash - holdings;
    else {
      result.cashChange = (result.cashChange ?? 0) + cash;
      result.holdingChange = (result.holdingChange ?? 0) + holdings;
    }
  }
  if (!Object.keys(result).length) return null;
  // Classify the residual before rounding any individual row. A rounding
  // difference is not an exchange-rate movement.
  const residual =
    summary.netWorth - baseline - Object.values(result).reduce((sum, v) => sum + v, 0);
  result[foreign && complete && !remaining.size ? "fxChange" : "unclassified"] = residual;

  let balance = Math.round((summary.netWorth - baseline) * 100);
  for (const key of Object.keys(result) as (keyof ChangeSources)[]) {
    const cents = Math.round(result[key]! * 100);
    if (!Number.isSafeInteger(cents)) return null;
    balance -= cents;
    if (cents) result[key] = cents / 100;
    else delete result[key];
  }
  if (!Number.isSafeInteger(balance)) return null;
  if (balance) result.rounding = balance / 100;
  return Object.keys(result).length ? result : null;
}
