import "server-only";
import { cache } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { FX_REFRESH_TTL_MS } from "@/lib/refresh-policy";
import { log, withTiming } from "@/lib/logger";

type RefreshRatesResult = {
  updated: number;
  /** Persisted rows whose rate changed compared with the previous value. */
  changed: number;
  /** True when the base currency's rates were fresh and no fetch happened. */
  skippedFresh: boolean;
  /** When the rates become stale again; null unless skippedFresh. */
  nextRefreshAt: string | null;
  /**
   * True when the external fetch returned nothing and the call was NOT
   * skipped-fresh — i.e. an actual failure/timeout, distinguishable from
   * "rates were fresh, nothing to do". Read paths keep serving cached
   * (possibly stale) rates; the UI should surface this.
   */
  fetchFailed: boolean;
};

type RefreshExchangeRatesOptions = {
  force?: boolean;
  redactIdentifiers?: boolean;
};

function redactedProviderError(
  error: unknown,
  metadata: Record<string, string | number>,
): Record<string, string | number> {
  const messageStatus =
    error instanceof Error ? Number(error.message.match(/\b([45]\d\d)\b/)?.[1]) : Number.NaN;
  return {
    ...metadata,
    errorType: error instanceof Error ? error.name : "unknown",
    ...(Number.isFinite(messageStatus) && { status: messageStatus }),
  };
}

async function withProviderTiming<T>(
  label: string,
  fn: () => Promise<T>,
  metadata: Record<string, string | number>,
  options: { redactIdentifiers?: boolean },
): Promise<T> {
  if (!options.redactIdentifiers) return withTiming(label, fn, metadata);
  const startedAt = Date.now();
  try {
    const result = await fn();
    log.info(label, { ...metadata, durationMs: Date.now() - startedAt });
    return result;
  } catch (error) {
    log.error(
      label,
      redactedProviderError(error, {
        ...metadata,
        durationMs: Date.now() - startedAt,
      }),
    );
    throw error;
  }
}

/** How long to wait (ms) before giving up on external rate APIs */
const RATE_FETCH_TIMEOUT_MS = 1200;

/**
 * Currencies the Frankfurter API (ECB reference rates) can serve as a base.
 * Anything outside this set (e.g. TWD) returns a guaranteed 404, so we skip
 * the primary source entirely for those bases and go straight to the
 * er-api fallback — saving a wasted round-trip on every refresh. The ECB
 * list changes only rarely; if it grows, an unsupported base simply keeps
 * using the fallback until added here.
 */
const FRANKFURTER_CURRENCIES = new Set([
  "AUD",
  "BGN",
  "BRL",
  "CAD",
  "CHF",
  "CNY",
  "CZK",
  "DKK",
  "EUR",
  "GBP",
  "HKD",
  "HUF",
  "IDR",
  "ILS",
  "INR",
  "ISK",
  "JPY",
  "KRW",
  "MXN",
  "MYR",
  "NOK",
  "NZD",
  "PHP",
  "PLN",
  "RON",
  "SEK",
  "SGD",
  "THB",
  "TRY",
  "USD",
  "ZAR",
]);

// In-process memo of the last successful refresh per base currency, so the
// staleness check costs no DB read (same warm-instance pattern as
// lib/rate-limit.ts). Cold starts simply refresh once and re-prime it.
const lastRateRefreshAt = new Map<string, number>();

/** Column scale is Decimal(28, 16); 12 decimals is short of the double's own
 * round-trip noise, so a value that survives the store/read cycle unchanged
 * never reports as changed while a real edit past the 8th decimal still does. */
const RATE_COMPARISON_DECIMALS = 12;

function decimalChangedAtDbScale(current: unknown, next: number): boolean {
  const currentNumber = Number(current);
  return (
    !Number.isFinite(currentNumber) ||
    !Number.isFinite(next) ||
    currentNumber.toFixed(RATE_COMPARISON_DECIMALS) !== next.toFixed(RATE_COMPARISON_DECIMALS)
  );
}

async function getPersistedFreshRefreshAt(baseCurrency: string): Promise<Date | null> {
  const result = await prisma.exchangeRate.aggregate({
    where: { fromCurrency: baseCurrency },
    _max: { updatedAt: true },
  });
  const refreshedAt = result._max.updatedAt;
  if (!refreshedAt || Date.now() - refreshedAt.getTime() >= FX_REFRESH_TTL_MS) return null;
  return refreshedAt;
}

/**
 * Cache Components read of all exchange rates.
 * Returns a plain object (`"use cache"` compatible). Invalidated by
 * the `exchange-rates` tag on refresh + cron snapshot.
 */
async function getCachedExchangeRates(): Promise<Record<string, number>> {
  "use cache";
  cacheTag("exchange-rates");
  cacheLife("hours");
  const rates = await prisma.exchangeRate.findMany({
    select: { fromCurrency: true, toCurrency: true, rate: true },
  });
  const map: Record<string, number> = {};
  for (const r of rates) {
    map[`${r.fromCurrency}_${r.toCurrency}`] = Number(r.rate);
  }
  return map;
}

/**
 * Load ALL cached exchange rates.
 * Uses the Cache Components layer (invalidated by the `exchange-rates`
 * tag) plus React cache() for per-render dedup. Returns a Map keyed
 * by "FROM_TO" (e.g. "USD_TWD").
 */
export const getAllExchangeRates = cache(async (): Promise<Map<string, number>> => {
  const rates = await getCachedExchangeRates();
  return new Map(Object.entries(rates));
});

/**
 * Load ALL exchange rates straight from the DB, bypassing the Cache
 * Components layer. Same "FROM_TO" → rate shape as `getAllExchangeRates`.
 *
 * For background jobs that write rates and then need to read them back in the
 * same run: the cron revalidates `exchange-rates` with `"max"`, which is
 * stale-while-revalidate, so `getAllExchangeRates` would hand back the
 * pre-refresh map. Render paths should keep using the cached reader.
 */
export async function getFreshExchangeRates(): Promise<Map<string, number>> {
  const rows = await prisma.exchangeRate.findMany({
    select: { fromCurrency: true, toCurrency: true, rate: true },
  });
  const map = new Map<string, number>();
  for (const r of rows) map.set(`${r.fromCurrency}_${r.toCurrency}`, Number(r.rate));
  return map;
}

/**
 * Derive a cross rate via USD from already-known rates, e.g.
 * TWD→EUR = (USD→EUR) / (USD→TWD). The daily cron warms USD rates for
 * every in-use currency, so this resolves most pairs that lack a direct
 * or inverse entry — without an external fetch.
 */
function crossRateViaUsd(
  get: (key: string) => number | undefined,
  from: string,
  to: string,
): number | undefined {
  const leg = (currency: string): number | undefined => {
    const direct = get(`USD_${currency}`);
    if (direct !== undefined) return direct;
    const inverse = get(`${currency}_USD`);
    return inverse !== undefined && inverse !== 0 ? 1 / inverse : undefined;
  };
  const usdToFrom = leg(from);
  const usdToTo = leg(to);
  if (usdToFrom === undefined || usdToTo === undefined || usdToFrom === 0) return undefined;
  return usdToTo / usdToFrom;
}

/**
 * Resolve a rate from a pre-loaded map, falling back to inverse, then
 * to a USD cross rate.
 */
export function resolveRate(
  rateMap: Map<string, number>,
  from: string,
  to: string,
): number | undefined {
  if (from === to) return 1;
  const direct = rateMap.get(`${from}_${to}`);
  if (direct !== undefined) return direct;
  const inverse = rateMap.get(`${to}_${from}`);
  if (inverse !== undefined && inverse !== 0) return 1 / inverse;
  return crossRateViaUsd((key) => rateMap.get(key), from, to);
}

/**
 * Race a promise against a timeout. Returns fallback if the promise
 * doesn't resolve within `ms` milliseconds.
 */
function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

/**
 * Fetch exchange rates from external APIs with a timeout guard.
 * Returns {} if all sources fail or timeout.
 *
 * Exported for unit testing; production callers use `refreshExchangeRates`.
 */
export async function fetchExchangeRates(
  base: string,
  options: { redactIdentifiers?: boolean } = {},
): Promise<Record<string, number>> {
  const doFetch = async (): Promise<Record<string, number>> => {
    // Primary: Frankfurter (ECB data, reliable but limited to the currencies
    // the ECB publishes). Skip it entirely for bases it can't serve (e.g.
    // TWD) — those return a guaranteed 404, so the gate avoids a wasted
    // round-trip before falling back. For a supported base, a transient
    // failure is logged at warn level (breadcrumb only, not a captured Sentry
    // error) and falls through; only a total failure of BOTH sources is
    // escalated to log.error further down.
    if (FRANKFURTER_CURRENCIES.has(base)) {
      const frankfurterStart = Date.now();
      try {
        const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=${base}`, {
          next: { revalidate: 3600 },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!data.rates || Object.keys(data.rates).length === 0) throw new Error("empty rates");
        log.info(
          "rates.frankfurter.fetch",
          options.redactIdentifiers
            ? {
                provider: "frankfurter",
                operation: "fetch",
                durationMs: Date.now() - frankfurterStart,
              }
            : { base, durationMs: Date.now() - frankfurterStart },
        );
        return data.rates as Record<string, number>;
      } catch (error) {
        // Transient failure for a supported base; fall through to backup.
        log.warn(
          "rates.frankfurter.fallback",
          options.redactIdentifiers
            ? redactedProviderError(error, {
                provider: "frankfurter",
                operation: "fallback",
                durationMs: Date.now() - frankfurterStart,
              })
            : {
                base,
                durationMs: Date.now() - frankfurterStart,
                error: error instanceof Error ? error.message : String(error),
              },
        );
      }
    }

    // Fallback (and primary for non-ECB bases): open.er-api.com (supports
    // 150+ currencies including TWD)
    try {
      const rates = await withProviderTiming(
        "rates.er_api.fetch",
        async () => {
          const res = await fetch(`https://open.er-api.com/v6/latest/${base}`, {
            next: { revalidate: 3600 },
          });
          const data = await res.json();
          if (data.result !== "success" || !data.rates) throw new Error("bad response");
          return Object.fromEntries(
            Object.entries(data.rates as Record<string, number>).filter(([key]) => key !== base),
          );
        },
        options.redactIdentifiers ? { provider: "er-api", operation: "fetch" } : { base },
        options,
      );
      return rates;
    } catch (error) {
      log.error(
        "rates.fetch.failed",
        options.redactIdentifiers
          ? redactedProviderError(error, { provider: "er-api", operation: "fetch" })
          : { base, error: String(error) },
      );
    }

    return {};
  };

  return withTimeout(doFetch(), RATE_FETCH_TIMEOUT_MS, {});
}

/**
 * Refresh all exchange rates for a base currency and persist to DB.
 * Uses batched concurrent upserts instead of sequential writes.
 *
 * Unless `force` (cron path), skips the external fetch entirely when this
 * base currency was refreshed within FX_REFRESH_TTL_MS — FX sources update
 * at most a few times a day, so refreshing on every dashboard interaction
 * buys nothing.
 */
export async function refreshExchangeRates(
  baseCurrency: string,
  opts: RefreshExchangeRatesOptions = {},
): Promise<RefreshRatesResult> {
  const last = lastRateRefreshAt.get(baseCurrency);
  if (!opts.force && last !== undefined && Date.now() - last < FX_REFRESH_TTL_MS) {
    log.info(
      "rates.refresh.skipped_fresh",
      opts.redactIdentifiers
        ? { operation: "refresh-skip", source: "memory" }
        : { base: baseCurrency },
    );
    return {
      updated: 0,
      changed: 0,
      skippedFresh: true,
      nextRefreshAt: new Date(last + FX_REFRESH_TTL_MS).toISOString(),
      fetchFailed: false,
    };
  }

  if (!opts.force) {
    const persistedRefreshAt = await getPersistedFreshRefreshAt(baseCurrency);
    if (persistedRefreshAt) {
      lastRateRefreshAt.set(baseCurrency, persistedRefreshAt.getTime());
      log.info(
        "rates.refresh.skipped_fresh_db",
        opts.redactIdentifiers
          ? { operation: "refresh-skip", source: "database" }
          : { base: baseCurrency },
      );
      return {
        updated: 0,
        changed: 0,
        skippedFresh: true,
        nextRefreshAt: new Date(persistedRefreshAt.getTime() + FX_REFRESH_TTL_MS).toISOString(),
        fetchFailed: false,
      };
    }
  }

  const rates = await fetchExchangeRates(baseCurrency, opts);
  const entries = Object.entries(rates);

  if (entries.length === 0) {
    // Genuine failure/timeout (lastRateRefreshAt deliberately NOT stamped,
    // so the next call retries immediately).
    return {
      updated: 0,
      changed: 0,
      skippedFresh: false,
      nextRefreshAt: null,
      fetchFailed: true,
    };
  }

  // Fetched rows carry the refresh instant; derived rows carry the epoch.
  // `getPersistedFreshRefreshAt` keys the freshness gate on MAX("updatedAt")
  // per `fromCurrency`, so a derived row stamped "now" would answer for a base
  // that was never actually fetched: after a USD refresh, refreshing TWD saw
  // the fresh derived TWD_USD row and skipped its own round-trip (#736).
  const refreshedAt = new Date().toISOString();
  const DERIVED_AT = new Date(0).toISOString();

  const rows: [fromCurrency: string, toCurrency: string, rate: number, updatedAt: string][] = [];
  for (const [toCurrency, rate] of entries) {
    rows.push([baseCurrency, toCurrency, rate, refreshedAt]);
    // Persist the inverse too, so direct lookups cover both directions and
    // resolveRate stops re-deriving 1/rate on every chained conversion.
    // Tradeoff: a later genuine fetch of `toCurrency` as base overwrites this
    // derived row (last-write-wins) — fine, since both come from the same
    // upstream snapshot and a fresher genuine rate is strictly better. The
    // GREATEST below keeps that genuine row's stamp even when the derived
    // write lands afterwards.
    if (rate !== 0) rows.push([toCurrency, baseCurrency, 1 / rate, DERIVED_AT]);
  }
  // Sort by pair so every statement locks rows in the same order: concurrent
  // refreshes (one per currency in /api/refresh) now write overlapping rows
  // (e.g. base=USD and base=TWD both upsert USD_TWD and TWD_USD), and
  // multi-row upserts taking the same locks in different orders can deadlock.
  rows.sort(([aFrom, aTo], [bFrom, bTo]) => `${aFrom}_${aTo}`.localeCompare(`${bFrom}_${bTo}`));

  // Two clauses, not one per pair: every row we are about to write has
  // `baseCurrency` on one side or the other, so this covers all of them. The
  // per-pair `OR` this replaced generated ~320 clauses per call (#641) — and the
  // cron issues one call per currency in use.
  const currentRows = await prisma.exchangeRate.findMany({
    where: { OR: [{ fromCurrency: baseCurrency }, { toCurrency: baseCurrency }] },
    select: { fromCurrency: true, toCurrency: true, rate: true },
  });
  const currentByPair = new Map(
    currentRows.map((row) => [`${row.fromCurrency}_${row.toCurrency}`, row]),
  );
  const changed = rows.reduce((count, [fromCurrency, toCurrency, rate]) => {
    const current = currentByPair.get(`${fromCurrency}_${toCurrency}`);
    return current === undefined || decimalChangedAtDbScale(current.rate, rate) ? count + 1 : count;
  }, 0);

  const params: unknown[] = [];
  const placeholders = rows.map(([fromCurrency, toCurrency, rate, updatedAt]) => {
    const base = params.length;
    params.push(fromCurrency, toCurrency, String(rate), updatedAt);
    return `($${base + 1}, $${base + 2}, $${base + 3}::numeric, $${base + 4}::timestamptz)`;
  });
  await prisma.$executeRawUnsafe(
    `INSERT INTO "ExchangeRate" ("fromCurrency", "toCurrency", rate, "updatedAt")
     VALUES ${placeholders.join(", ")}
     ON CONFLICT ("fromCurrency", "toCurrency") DO UPDATE SET
       rate        = EXCLUDED.rate,
       "updatedAt" = GREATEST("ExchangeRate"."updatedAt", EXCLUDED."updatedAt")`,
    ...params,
  );

  // Stamp only after a successful persist so failed refreshes retry.
  lastRateRefreshAt.set(baseCurrency, Date.now());
  // `updated` counts fetched (forward) rates only — it feeds the user-facing
  // "N rates updated" toast; counting derived inverse rows would double it.
  return {
    updated: entries.length,
    changed,
    skippedFresh: false,
    nextRefreshAt: null,
    fetchFailed: false,
  };
}

/**
 * Every "FROM→BASE" pair the user's data references that resolveRate cannot
 * resolve (no direct, inverse, or USD-cross rate). Non-empty means some
 * displayed values are silently unconverted (the render-time ?? 1 fallback),
 * so the layout shows a warning banner while this is non-empty.
 */
export async function getUnresolvedRatePairs(
  userId: string,
  baseCurrency: string,
): Promise<string[]> {
  "use cache";
  cacheTag("exchange-rates");
  cacheTag("accounts");
  cacheTag(`accounts:${userId}`);
  cacheTag("goals");
  cacheTag(`goals:${userId}`);
  cacheTag("snapshots");
  cacheTag(`history:${userId}`);
  cacheLife("minutes");

  const [accounts, goals, snapshotCurrencies, allRatesMap] = await Promise.all([
    prisma.account.findMany({
      where: { userId, isActive: true },
      // Open positions only: a closed one is worth zero, so its rate converts nothing.
      select: {
        currency: true,
        holdings: { where: { quantity: { gt: 0 } }, select: { currency: true, symbol: true } },
      },
    }),
    prisma.goal.findMany({ where: { userId }, select: { targetCurrency: true } }),
    // Prisma's in-memory distinct otherwise transfers every historical row
    // to the app just to render the shared currency warning.
    prisma.netWorthSnapshot.groupBy({
      by: ["baseCurrency"],
      where: { userId },
    }),
    getAllExchangeRates(),
  ]);

  const currencies = new Set<string>();
  for (const account of accounts) {
    currencies.add(account.currency);
    for (const holding of account.holdings) currencies.add(holding.currency);
  }
  // Cached prices can be denominated differently from the holding's stored
  // currency (see net-worth-service's marketValue conversion comment).
  const symbols = accounts.flatMap((a) => a.holdings.map((h) => h.symbol));
  if (symbols.length > 0) {
    const prices = await prisma.priceCache.findMany({
      where: { symbol: { in: symbols } },
      select: { currency: true },
      distinct: ["currency"],
    });
    for (const price of prices) currencies.add(price.currency);
  }
  for (const goal of goals) currencies.add(goal.targetCurrency);
  for (const snapshot of snapshotCurrencies) currencies.add(snapshot.baseCurrency);

  const unresolved: string[] = [];
  for (const currency of currencies) {
    if (currency === baseCurrency) continue;
    if (resolveRate(allRatesMap, currency, baseCurrency) === undefined) {
      unresolved.push(`${currency}→${baseCurrency}`);
    }
  }
  return unresolved.sort();
}
