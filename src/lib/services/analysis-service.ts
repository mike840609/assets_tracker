import type {
  NormalizedSnapshot,
  SnapshotBreakdown,
  AccountMeta,
  AccountMonthlyContribution,
} from "./history-service";
import type { NetWorthSummary } from "@/lib/types";

/**
 * One month's worth of net-worth aggregation.
 * `endNetWorth` is the last snapshot within the month; `startNetWorth` is the
 * last snapshot of the previous month (or the first snapshot of this month if
 * no prior data exists). Deltas are end - start.
 */
export interface MonthlyBucket {
  /** YYYY-MM — stable sort/grouping key. */
  monthKey: string;
  /** ISO date of the end snapshot for this month (YYYY-MM-DD). */
  endDate: string;
  /** Net worth at the start of the month (last snapshot of prior month, or the first snapshot of this month if no prior data). */
  startNetWorth: number;
  /** Net worth at the last snapshot of the month. */
  endNetWorth: number;
  /** Total assets at the end of the month. */
  totalAssets: number;
  /** Total liabilities at the end of the month. */
  totalLiabilities: number;
  /** endNetWorth - startNetWorth (same currency as the normalized snapshots). */
  deltaNetWorth: number;
  /** Percent change vs. startNetWorth; null when startNetWorth is 0. */
  deltaPct: number | null;
  /** True when this month has no snapshot data and was synthesized to fill the range. */
  isEmpty?: boolean;
}

export interface AnalysisKpis {
  /** Month with the largest positive deltaNetWorth, or null when no buckets have deltas. */
  best: MonthlyBucket | null;
  /** Month with the largest negative deltaNetWorth, or null when no buckets have deltas. */
  worst: MonthlyBucket | null;
  /** Mean of deltaNetWorth across all buckets; 0 when no buckets. */
  avgMonthlyDelta: number;
  /** YTD growth = latest bucket endNetWorth - (last snapshot of prior year, or first snapshot of current year). */
  ytdDelta: number;
  /** Percent YTD growth, null when the YTD baseline is 0. */
  ytdPct: number | null;
}

/**
 * Aggregate a chronologically sorted snapshot series into one bucket per
 * calendar month. Months with no snapshots are omitted. The earliest bucket
 * has no prior-month baseline, so its delta is computed against its own first
 * snapshot (usually zero) — callers that want to hide "incomplete" first
 * buckets can filter them out.
 */
export function aggregateMonthlyChange(snapshots: NormalizedSnapshot[]): MonthlyBucket[] {
  if (snapshots.length === 0) return [];

  // Group snapshots by YYYY-MM. The input is already sorted ascending by date
  // (see history-service.normalizeSnapshots), so `last` ends up being the
  // actual month-end snapshot and `first` the month-start.
  const groups = new Map<string, { first: NormalizedSnapshot; last: NormalizedSnapshot }>();

  for (const s of snapshots) {
    const monthKey = s.date.slice(0, 7); // "YYYY-MM"
    const existing = groups.get(monthKey);
    if (!existing) {
      groups.set(monthKey, { first: s, last: s });
    } else {
      existing.last = s;
    }
  }

  const sortedKeys = Array.from(groups.keys()).sort();
  const buckets: MonthlyBucket[] = [];

  for (let i = 0; i < sortedKeys.length; i++) {
    const key = sortedKeys[i];
    const group = groups.get(key)!;
    const prevKey = sortedKeys[i - 1];
    const startNetWorth = prevKey ? groups.get(prevKey)!.last.netWorth : group.first.netWorth;
    const endNetWorth = group.last.netWorth;
    const deltaNetWorth = endNetWorth - startNetWorth;
    const deltaPct = startNetWorth === 0 ? null : (deltaNetWorth / Math.abs(startNetWorth)) * 100;

    buckets.push({
      monthKey: key,
      endDate: group.last.date,
      startNetWorth,
      endNetWorth,
      totalAssets: group.last.totalAssets,
      totalLiabilities: group.last.totalLiabilities,
      deltaNetWorth,
      deltaPct,
      isEmpty: false,
    });
  }

  return buckets;
}

/**
 * Pad a MonthlyBucket array so that every calendar month from rangeStart to
 * rangeEnd appears. Months with no data are represented with isEmpty:true and
 * all numeric fields set to 0.
 *
 * @param buckets   Output of aggregateMonthlyChange(), already sorted asc.
 * @param rangeStart  First month to show (day/time ignored).
 * @param rangeEnd    Last month to show (day/time ignored).
 */
export function fillMonthRange(
  buckets: MonthlyBucket[],
  rangeStart: Date,
  rangeEnd: Date,
): MonthlyBucket[] {
  const byKey = new Map(buckets.map((b) => [b.monthKey, b]));
  const result: MonthlyBucket[] = [];
  // rangeStart/rangeEnd are constructed as UTC-midnight (`new Date(Date.UTC(...))`)
  // by callers, so read them back with UTC getters. Local getters would roll the
  // boundary back a month in any timezone west of UTC (#507), dropping the current
  // month and prepending a phantom empty one.
  const cursor = new Date(Date.UTC(rangeStart.getUTCFullYear(), rangeStart.getUTCMonth(), 1));
  const endKey = `${rangeEnd.getUTCFullYear()}-${String(rangeEnd.getUTCMonth() + 1).padStart(2, "0")}`;
  while (true) {
    const year = cursor.getUTCFullYear();
    const month = cursor.getUTCMonth();
    const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
    result.push(
      byKey.get(monthKey) ?? {
        monthKey,
        endDate: monthKey,
        startNetWorth: 0,
        endNetWorth: 0,
        totalAssets: 0,
        totalLiabilities: 0,
        deltaNetWorth: 0,
        deltaPct: null,
        isEmpty: true,
      },
    );
    if (monthKey === endKey) break;
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return result;
}

/**
 * Compute KPI summary statistics from the full snapshot series.
 *
 * We pass both the buckets and the raw snapshots because YTD requires the
 * last snapshot of the prior year (which isn't necessarily inside the selected
 * bucket range).
 */
export function computeKpis(
  buckets: MonthlyBucket[],
  snapshots: NormalizedSnapshot[],
  /** "YYYY-MM" of the month still in progress — a partial month can't compete with full ones. */
  inProgressMonthKey?: string,
): AnalysisKpis {
  const completeBuckets = buckets.filter((b) => !b.isEmpty && b.monthKey !== inProgressMonthKey);

  let best: MonthlyBucket | null = null;
  let worst: MonthlyBucket | null = null;
  let sum = 0;
  for (const b of completeBuckets) {
    sum += b.deltaNetWorth;
    if (!best || b.deltaNetWorth > best.deltaNetWorth) best = b;
    if (!worst || b.deltaNetWorth < worst.deltaNetWorth) worst = b;
  }
  const avgMonthlyDelta = completeBuckets.length > 0 ? sum / completeBuckets.length : 0;

  if (snapshots.length === 0) {
    return { best, worst, avgMonthlyDelta, ytdDelta: 0, ytdPct: null };
  }

  // YTD: prefer the last snapshot from the prior year as the baseline;
  // otherwise fall back to the first snapshot of the current year.
  const latest = snapshots[snapshots.length - 1];
  const currentYear = latest.date.slice(0, 4);
  const priorYearSnapshots = snapshots.filter((s) => s.date.slice(0, 4) < currentYear);
  const currentYearSnapshots = snapshots.filter((s) => s.date.slice(0, 4) === currentYear);

  const baseline =
    priorYearSnapshots[priorYearSnapshots.length - 1]?.netWorth ??
    currentYearSnapshots[0]?.netWorth ??
    0;
  const ytdDelta = latest.netWorth - baseline;
  const ytdPct = baseline === 0 ? null : (ytdDelta / Math.abs(baseline)) * 100;

  return { best, worst, avgMonthlyDelta, ytdDelta, ytdPct };
}

export { formatMonthLabel } from "@/lib/chart-formatters";

// ---------------------------------------------------------------------------
// Phase 2 types
// ---------------------------------------------------------------------------

/** Net cash contribution (DEPOSIT − WITHDRAWAL) for one calendar month. */
export interface MonthlyContribution {
  /** "YYYY-MM" */
  monthKey: string;
  /** Net deposits in baseCurrency (positive = net deposit, negative = net withdrawal). */
  contributions: number;
}

/**
 * One month's worth of cash-flow decomposition.
 * Combines contribution data with the matching MonthlyBucket delta.
 */
export interface CashFlowBucket {
  /** "YYYY-MM" */
  monthKey: string;
  /** Net cash deposits/withdrawals in baseCurrency. */
  contributions: number;
  /** deltaNetWorth − contributions: value created/destroyed by market movement. */
  marketPerformance: number;
  /** Raw net-worth change for the month (from MonthlyBucket). */
  deltaNetWorth: number;
  /** True when no snapshot data exists for this month. */
  isEmpty?: boolean;
}

/**
 * One data point in the category trend series.
 * Keys beyond "monthKey" are AccountCategory enum values → total value in baseCurrency.
 */
export interface CategoryDataPoint {
  /** "YYYY-MM" */
  monthKey: string;
  [category: string]: number | string;
}

// ---------------------------------------------------------------------------
// Phase 2 pure functions (no DB access)
// ---------------------------------------------------------------------------

/**
 * Merge MonthlyBucket deltas with per-month cash contributions to produce
 * CashFlowBucket array suitable for the stacked cash-flow chart.
 *
 * @param buckets  Output of fillMonthRange() (padded, sorted asc).
 * @param contributions  Per-month net cash (see computeAnalysisRangeSeries).
 */
export function buildCashFlowBuckets(
  buckets: MonthlyBucket[],
  contributions: MonthlyContribution[],
): CashFlowBucket[] {
  const contribMap = new Map(contributions.map((c) => [c.monthKey, c.contributions]));

  // An empty month shows no change; the next real month's delta spans the gap,
  // so the gap's cash lands there too.
  let pending = 0;
  return buckets.map((b) => {
    const monthCash = contribMap.get(b.monthKey) ?? 0;
    if (b.isEmpty) pending += monthCash;
    const contrib = b.isEmpty ? 0 : monthCash + pending;
    if (!b.isEmpty) pending = 0;
    return {
      monthKey: b.monthKey,
      contributions: contrib,
      marketPerformance: b.deltaNetWorth - contrib,
      deltaNetWorth: b.deltaNetWorth,
      isEmpty: b.isEmpty,
    };
  });
}

/** One month's cumulative (running-total) decomposition of net-worth growth. */
export interface CumulativeGrowthPoint {
  /** "YYYY-MM" */
  monthKey: string;
  /** Running total of net cash deposited/withdrawn since the range start. */
  cumulativeContributions: number;
  /** Running total of market gains/losses since the range start. */
  cumulativeMarket: number;
  /** cumulativeContributions + cumulativeMarket. */
  cumulativeTotal: number;
  isEmpty?: boolean;
}

/**
 * Turn per-month cash-flow buckets into cumulative running totals, so a stacked
 * area can show how much of the range's net-worth growth came from saving vs.
 * the market. Empty (padded) months add zero, leaving the running totals flat.
 *
 * @param buckets  Output of buildCashFlowBuckets() (padded, sorted asc).
 */
export function buildCumulativeGrowth(buckets: CashFlowBucket[]): CumulativeGrowthPoint[] {
  let contrib = 0;
  let market = 0;
  return buckets.map((b) => {
    contrib += b.contributions;
    market += b.marketPerformance;
    return {
      monthKey: b.monthKey,
      cumulativeContributions: contrib,
      cumulativeMarket: market,
      cumulativeTotal: contrib + market,
      isEmpty: b.isEmpty,
    };
  });
}

/**
 * Aggregate snapshot breakdown data into one CategoryDataPoint per calendar
 * month. Uses the last snapshot of each month (same convention as
 * aggregateMonthlyChange). Missing categories default to 0.
 *
 * @param snapshots  From getRawHistoryWithBreakdown().snapshots, filtered to range.
 * @param accounts   From getRawHistoryWithBreakdown().accounts.
 */
export function aggregateCategoryHistory(
  snapshots: SnapshotBreakdown[],
  accounts: AccountMeta[],
): CategoryDataPoint[] {
  if (snapshots.length === 0) return [];

  // Keep last snapshot per month (input sorted asc → last write wins).
  const byMonth = new Map<string, SnapshotBreakdown>();
  for (const s of snapshots) {
    byMonth.set(s.date.slice(0, 7), s);
  }

  return Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, snap]) => {
      const point: CategoryDataPoint = { monthKey };
      for (const account of accounts) {
        // Composition of what you own; stacking debts on top would inflate the total.
        if (account.type === "LIABILITY") continue;
        const val = snap.accountValues[account.id] ?? 0;
        point[account.category] = Number(point[account.category] ?? 0) + val;
      }
      return point;
    });
}

/** One point in the drawdown ("underwater") series. */
export interface DrawdownPoint {
  /** Snapshot date, ISO "YYYY-MM-DD". */
  date: string;
  /** Same as date — X-axis / tooltip label. */
  label: string;
  /** Percent below the running all-time peak (<= 0). */
  drawdownPct: number;
}

/**
 * Net-worth drawdown series: how far below the prior all-time peak each snapshot
 * sits, as a non-positive percentage.
 *
 * The running peak accumulates across the FULL input history, then only points on
 * or after `rangeStartIso` are returned — so a drawdown that began before the
 * visible window still renders truthfully (all-time peak, not window-local).
 *
 * @param snapshots  Full history, ascending by date.
 * @param rangeStartIso  Inclusive lower bound ("YYYY-MM-DD") for the returned slice.
 */
export function computeDrawdownSeries(
  snapshots: NormalizedSnapshot[],
  rangeStartIso: string,
): DrawdownPoint[] {
  let peak = 0;
  const out: DrawdownPoint[] = [];
  for (const s of snapshots) {
    if (s.netWorth > peak) peak = s.netWorth;
    if (s.date < rangeStartIso) continue;
    // ponytail: peak <= 0 (all-negative net worth) can't yield a meaningful ratio;
    // emit 0 rather than dividing by zero. Upgrade only if negative-net-worth
    // users ever need a signed drawdown.
    const drawdownPct = peak > 0 ? ((s.netWorth - peak) / peak) * 100 : 0;
    out.push({ date: s.date, label: s.date, drawdownPct });
  }
  return out;
}

// ---------------------------------------------------------------------------
// F11 — Performance attribution
// ---------------------------------------------------------------------------

/** Per-account attribution of net-worth change for a selected period. */
export interface AttributionItem {
  accountId: string;
  accountName: string;
  category: string;
  startValue: number;
  endValue: number;
  /** endValue − startValue */
  totalDelta: number;
  /** Net cash deposited / withdrawn to this account during the period. */
  cashContribution: number;
  /** totalDelta − cashContribution: value created/destroyed by market movement. */
  marketPerformance: number;
}

/** Legacy snapshots carry only totals, no per-account breakdown. */
const hasBreakdown = (s: SnapshotBreakdown) => Object.keys(s.accountValues).length > 0;

/**
 * Where per-account attribution can start: the first snapshot in the window that
 * carries a breakdown. Legacy snapshots hold only totals, so starting from one
 * would count every account's full value as gained in range. Cash counts from
 * that snapshot's month when it sits inside the range.
 * ponytail: monthly flow buckets can't split the start month, so its flows count
 * in full — same approximation as a range with no prior baseline.
 */
export function attributionStart(
  snapshots: SnapshotBreakdown[],
  rangeStartMonthKey: string,
): { startSnap: SnapshotBreakdown; flowStartMonthKey: string } | null {
  const startSnap = snapshots.find(hasBreakdown);
  if (!startSnap || startSnap === snapshots.at(-1)) return null;
  const month = startSnap.date.slice(0, 7);
  return { startSnap, flowStartMonthKey: month > rangeStartMonthKey ? month : rangeStartMonthKey };
}

/**
 * Compute per-account performance attribution for a period.
 *
 * @param snapshots         Breakdown snapshots filtered to the selected range.
 * @param accounts          All user accounts (from getRawHistoryWithBreakdown).
 * @param accountCashFlows  Per-account monthly cash flows (from getAccountMonthlyCashFlow).
 * @param rangeStartMonthKey "YYYY-MM" — cash flows before this month are excluded.
 */
export function computePerformanceAttribution(
  snapshots: SnapshotBreakdown[],
  accounts: AccountMeta[],
  accountCashFlows: AccountMonthlyContribution[],
  rangeStartMonthKey: string,
): AttributionItem[] {
  const start = attributionStart(snapshots, rangeStartMonthKey);
  if (!start) return [];
  const { startSnap, flowStartMonthKey } = start;
  const endSnap = snapshots[snapshots.length - 1];

  const cashByAccount = new Map<string, number>();
  for (const c of accountCashFlows) {
    if (c.monthKey >= flowStartMonthKey) {
      cashByAccount.set(c.accountId, (cashByAccount.get(c.accountId) ?? 0) + c.contributions);
    }
  }

  return accounts
    .map((account) => {
      const netWorthDirection = account.type === "LIABILITY" ? -1 : 1;
      const startValue = (startSnap.accountValues[account.id] ?? 0) * netWorthDirection;
      const endValue = (endSnap.accountValues[account.id] ?? 0) * netWorthDirection;
      const totalDelta = endValue - startValue;
      const cashContribution = cashByAccount.get(account.id) ?? 0;
      const marketPerformance = totalDelta - cashContribution;
      return {
        accountId: account.id,
        accountName: account.name,
        category: account.category,
        startValue,
        endValue,
        totalDelta,
        cashContribution,
        marketPerformance,
      };
    })
    .filter((a) => a.totalDelta !== 0 || a.cashContribution !== 0)
    .sort((a, b) => Math.abs(b.totalDelta) - Math.abs(a.totalDelta))
    .slice(0, 10);
}

/**
 * Money that shows up without a deposit record — a newly added account's opening
 * value — is not market performance. Append each account's value at the first
 * snapshot that contains it as a contribution in that month (net-worth signed).
 * Accounts in the first-ever snapshot are the baseline itself, so they're skipped;
 * deleted accounts are skipped because their sign (asset vs. liability) is unknown.
 * Pairs with the per-account floor in getAccountMonthlyCashFlow, which drops
 * flows from before an account's first snapshot so they aren't counted twice.
 */
export function addFirstAppearanceContributions(
  snapshots: SnapshotBreakdown[],
  accounts: AccountMeta[],
  flows: AccountMonthlyContribution[],
): AccountMonthlyContribution[] {
  const direction = new Map(accounts.map((a) => [a.id, a.type === "LIABILITY" ? -1 : 1]));
  // Legacy snapshots carry no breakdown; the first one that does is the baseline.
  const withBreakdown = snapshots.filter(hasBreakdown);
  const seen = new Set(Object.keys(withBreakdown[0]?.accountValues ?? {}));
  const added: AccountMonthlyContribution[] = [];
  for (const s of withBreakdown.slice(1)) {
    for (const [accountId, value] of Object.entries(s.accountValues)) {
      if (seen.has(accountId)) continue;
      seen.add(accountId);
      const sign = direction.get(accountId);
      if (sign === undefined || value === 0) continue;
      added.push({ accountId, monthKey: s.date.slice(0, 7), contributions: value * sign });
    }
  }
  return added.length > 0 ? [...flows, ...added] : flows;
}

/** Account categories that count as "investments" for the portfolio return KPI. */
const INVESTMENT_CATEGORIES = new Set(["BROKERAGE", "CRYPTO_WALLET"]);

export type CostBasisTransactionType = "BUY" | "SELL" | "EDIT";

export interface CostBasisTransaction {
  type: CostBasisTransactionType;
  quantity: number;
  unitPrice?: number | null;
}

export interface CostBasisPosition {
  quantity: number;
  costBasis: number;
  hasCostBasis: boolean;
}

export interface InvestmentCostBasisSummary {
  marketValue: number;
  /** Market value of only the holdings that have a known cost basis. */
  costedMarketValue: number;
  costBasis: number;
  unrealizedGain: number | null;
  unrealizedGainPct: number | null;
  pricedHoldingCount: number;
  costedHoldingCount: number;
}

export function computeRemainingCostBasis(transactions: CostBasisTransaction[]): CostBasisPosition {
  let quantity = 0;
  let costedQuantity = 0;
  let costBasis = 0;

  for (const tx of transactions) {
    if (tx.type === "EDIT") {
      // EDIT rows store a signed quantity *delta* (see balance.ts /
      // holdings PATCH), never an absolute position size. Positive deltas
      // behave like a BUY (costed only when unitPrice is present); negative
      // deltas behave like a SELL at average cost.
      const delta = tx.quantity;
      if (delta > 0) {
        quantity += delta;
        if (tx.unitPrice != null) {
          costedQuantity += delta;
          costBasis += delta * tx.unitPrice;
        }
      } else if (delta < 0) {
        const removed = Math.min(-delta, quantity);
        quantity = Math.max(0, quantity + delta);
        if (costedQuantity > 0 && costBasis > 0) {
          const costedRemoved = Math.min(removed, costedQuantity);
          const avgCost = costBasis / costedQuantity;
          costedQuantity = Math.max(0, costedQuantity - costedRemoved);
          costBasis = Math.max(0, costBasis - costedRemoved * avgCost);
        }
        if (quantity === 0 || costedQuantity === 0) {
          costedQuantity = 0;
          costBasis = 0;
        }
      }
      continue;
    }

    const qty = Math.max(0, tx.quantity);
    if (qty === 0) continue;

    if (tx.type === "BUY") {
      quantity += qty;
      if (tx.unitPrice != null) {
        costedQuantity += qty;
        costBasis += qty * tx.unitPrice;
      }
      continue;
    }

    if (tx.type === "SELL") {
      if (quantity <= 0) continue;
      const sold = Math.min(qty, quantity);
      quantity = Math.max(0, quantity - sold);
      if (costedQuantity > 0 && costBasis > 0) {
        const costedSold = Math.min(sold, costedQuantity);
        const avgCost = costBasis / costedQuantity;
        costedQuantity = Math.max(0, costedQuantity - costedSold);
        costBasis = Math.max(0, costBasis - costedSold * avgCost);
      }
      if (quantity === 0 || costedQuantity === 0) {
        costedQuantity = 0;
        costBasis = 0;
      }
      continue;
    }
  }

  return {
    quantity,
    costBasis,
    hasCostBasis: costBasis > 0,
  };
}

/**
 * Period return of the user's investment accounts (BROKERAGE + CRYPTO_WALLET)
 * over the selected range, as a fraction (0.072 = +7.2%).
 *
 * Simple Modified-Dietz approximation: contributions are assumed to arrive
 * mid-period, so they carry half weight in the denominator.
 * // ponytail: half-weight Dietz, upgrade to dated-flow Dietz/XIRR if it ever feels wrong
 *
 *   gain = Σ (endValue − startValue − cashContribution)
 *   base = Σ startValue + (Σ cashContribution) / 2
 *
 * Returns null when: fewer than 2 snapshots, no investment accounts, or base ≤ 0.
 *
 * @param snapshots          Breakdown snapshots filtered to the selected range.
 * @param accounts           All user accounts (from getRawHistoryWithBreakdown).
 * @param accountCashFlows   Per-account monthly cash flows (from getAccountMonthlyCashFlow).
 * @param rangeStartMonthKey "YYYY-MM" — cash flows before this month are excluded.
 */
export function computeInvestmentReturn(
  snapshots: SnapshotBreakdown[],
  accounts: AccountMeta[],
  accountCashFlows: AccountMonthlyContribution[],
  rangeStartMonthKey: string,
): number | null {
  const start = attributionStart(snapshots, rangeStartMonthKey);
  if (!start) return null;

  const investmentIds = new Set(
    accounts.filter((a) => INVESTMENT_CATEGORIES.has(a.category)).map((a) => a.id),
  );
  if (investmentIds.size === 0) return null;

  const { startSnap, flowStartMonthKey } = start;
  const endSnap = snapshots[snapshots.length - 1];

  const cashByAccount = new Map<string, number>();
  for (const c of accountCashFlows) {
    if (c.monthKey >= flowStartMonthKey && investmentIds.has(c.accountId)) {
      cashByAccount.set(c.accountId, (cashByAccount.get(c.accountId) ?? 0) + c.contributions);
    }
  }

  let gain = 0;
  let base = 0;
  for (const id of investmentIds) {
    const startValue = startSnap.accountValues[id] ?? 0;
    const endValue = endSnap.accountValues[id] ?? 0;
    const cash = cashByAccount.get(id) ?? 0;
    gain += endValue - startValue - cash;
    base += startValue + cash / 2;
  }

  return base > 0 ? gain / base : null;
}

/** One month of the investment return trend (bars = monthly, line = chained index). */
export interface ReturnTrendPoint {
  /** YYYY-MM. */
  monthKey: string;
  /** Half-weight Dietz return for the month as a fraction; null when the month is empty or its base ≤ 0. */
  monthlyReturn: number | null;
  /** Π(1 + rᵢ) − 1 over non-null months so far; null until the first computable month, carried forward through gaps. */
  cumulativeReturn: number | null;
  /** True when the month has no snapshot data (synthesized to align the X axis). */
  isEmpty?: boolean;
}

/**
 * Monthly investment-return series over the selected range, one point per
 * entry in `monthKeys` (the shared month axis from the range's buckets).
 *
 * Same scope and math as computeInvestmentReturn, applied per month:
 * start = previous month-end investment value (first month: first snapshot
 * within that month), end = this month-end, cash at half weight.
 * // ponytail: chained monthly Dietz ≠ single-period KPI Dietz — expected, not reconciled
 *
 * @param snapshots        Breakdown snapshots filtered to the selected range, sorted ascending.
 * @param accounts         All user accounts (from getRawHistoryWithBreakdown).
 * @param accountCashFlows Per-account monthly cash flows (from getAccountMonthlyCashFlow).
 * @param monthKeys        Ordered "YYYY-MM" keys defining the X axis (from the range's buckets).
 */
export function computeInvestmentReturnSeries(
  snapshots: SnapshotBreakdown[],
  accounts: AccountMeta[],
  accountCashFlows: AccountMonthlyContribution[],
  monthKeys: string[],
): ReturnTrendPoint[] {
  // A total-only month reads as zero invested and would fake a jump.
  const withBreakdown = snapshots.filter(hasBreakdown);
  if (withBreakdown.length < 2) return [];

  const investmentIds = new Set(
    accounts.filter((a) => INVESTMENT_CATEGORIES.has(a.category)).map((a) => a.id),
  );
  if (investmentIds.size === 0) return [];

  const investmentValue = (s: SnapshotBreakdown) => {
    let total = 0;
    for (const id of investmentIds) total += s.accountValues[id] ?? 0;
    return total;
  };

  const cashByMonth = new Map<string, number>();
  for (const c of accountCashFlows) {
    if (investmentIds.has(c.accountId)) {
      cashByMonth.set(c.monthKey, (cashByMonth.get(c.monthKey) ?? 0) + c.contributions);
    }
  }

  // Input is sorted ascending by date, so `last` set wins per month.
  const monthFirst = new Map<string, SnapshotBreakdown>();
  const monthLast = new Map<string, SnapshotBreakdown>();
  for (const s of withBreakdown) {
    const key = s.date.slice(0, 7);
    if (!monthFirst.has(key)) monthFirst.set(key, s);
    monthLast.set(key, s);
  }

  // A snapshot before the first month (the range's pre-start baseline) anchors
  // that month, so its change isn't measured from mid-month.
  const before = withBreakdown.filter((s) => s.date.slice(0, 7) < monthKeys[0]).at(-1);
  let prevEnd: number | null = before ? investmentValue(before) : null;
  let index: number | null = null;
  // Cash between that baseline and the first month belongs to the first change.
  let pendingCash = 0;
  if (before) {
    const beforeMonth = before.date.slice(0, 7);
    for (const [monthKey, cash] of cashByMonth) {
      if (monthKey > beforeMonth && monthKey < monthKeys[0]) pendingCash += cash;
    }
  }
  return monthKeys.map((monthKey) => {
    const endSnap = monthLast.get(monthKey);
    if (!endSnap) {
      if (prevEnd !== null) pendingCash += cashByMonth.get(monthKey) ?? 0;
      return { monthKey, monthlyReturn: null, cumulativeReturn: index, isEmpty: true };
    }
    const start = prevEnd ?? investmentValue(monthFirst.get(monthKey)!);
    const end = investmentValue(endSnap);
    const cash = (cashByMonth.get(monthKey) ?? 0) + pendingCash;
    pendingCash = 0;
    prevEnd = end;
    const base = start + cash / 2;
    if (base <= 0) {
      return { monthKey, monthlyReturn: null, cumulativeReturn: index };
    }
    const r = (end - start - cash) / base;
    index = index === null ? r : (1 + index) * (1 + r) - 1;
    return { monthKey, monthlyReturn: r, cumulativeReturn: index };
  });
}

// ---------------------------------------------------------------------------
// Portfolio concentration
// ---------------------------------------------------------------------------

/** One position in the concentration breakdown (share of total assets). */
export interface ConcentrationPosition {
  label: string;
  /** 0..100 — this holding's percent of total assets. */
  pct: number;
}

/** Point-in-time portfolio concentration. */
export interface ConcentrationResult {
  /** Up to 5 largest positions, descending by pct. */
  top: ConcentrationPosition[];
  /** Largest single position as a percent of invested assets (0 when empty). */
  topHoldingPct: number;
  /** Combined share of the `top` positions, in percent (0 when empty). */
  topSharePct: number;
}

/** Categories whose non-holding balance is cash, not a position. */
const CASH_CATEGORIES = new Set(["BANK", "BROKERAGE", "CRYPTO_WALLET"]);

/**
 * Portfolio concentration from the current net-worth summary: each priced holding
 * across ASSET accounts, plus the non-holding value of non-cash accounts (a home,
 * a car) as one position each, as a share of those invested assets. Cash and
 * liabilities are neither positions nor part of the denominator, so a large cash
 * balance can't flatten every position to ~0%. Pure — no DB access.
 */
export function computeConcentration(summary: NetWorthSummary): ConcentrationResult {
  const valueByLabel = new Map<string, number>();
  const add = (label: string, value: number) => {
    if (value > 0) valueByLabel.set(label, (valueByLabel.get(label) ?? 0) + value);
  };

  for (const account of summary.accounts) {
    if (account.type !== "ASSET") continue;
    let holdingsValue = 0;
    for (const h of account.holdings) {
      const value = h.marketValueInBaseCurrency ?? 0;
      holdingsValue += value;
      add(h.name || h.symbol, value);
    }
    if (!CASH_CATEGORIES.has(account.category)) {
      add(account.name, account.totalValueInBaseCurrency - holdingsValue);
    }
  }

  let invested = 0;
  for (const value of valueByLabel.values()) invested += value;
  const positions: ConcentrationPosition[] = [];
  for (const [label, value] of valueByLabel) {
    positions.push({ label, pct: (value / invested) * 100 });
  }

  positions.sort((a, b) => b.pct - a.pct);
  const top = positions.slice(0, 5);
  return {
    top,
    topHoldingPct: top[0]?.pct ?? 0,
    topSharePct: top.reduce((sum, p) => sum + p.pct, 0),
  };
}
