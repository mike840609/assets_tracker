/**
 * Shared throttling policy for manual market-data refreshes.
 *
 * Isomorphic constants (no `server-only`): the server freshness gate and the
 * client cooldown both import from here so the two layers can't drift apart.
 */

/** Skip external price fetches for symbols cached more recently than this. */
export const PRICE_REFRESH_TTL_MS = 60 * 1000;

/**
 * Skip external FX fetches for base currencies refreshed more recently than
 * this. Upstream sources (frankfurter = ECB, open.er-api) update at most a
 * few times a day, so an hour is already generous.
 */
export const FX_REFRESH_TTL_MS = 60 * 60 * 1000;

/**
 * Treat FX rates older than this as stale in the UI (warning badge). The
 * daily cron warms rates every 24h, so 48h means at least two consecutive
 * misses — a real signal, not a weekend gap (FX sources still publish Friday
 * rates that stay valid over the weekend, and the cron keeps stamping them).
 */
export const FX_RATES_STALE_MS = 48 * 60 * 60 * 1000;

/**
 * Treat a snapshot older than this as stale in the UI (warning badge). Two
 * missed daily crons = a genuine gap, not a normal overnight window.
 */
export const SNAPSHOT_STALE_MS = 48 * 60 * 60 * 1000;

/**
 * Refuse to price a recurring-investment (DCA) buy from a cached price older
 * than this. The daily cron refreshes held symbols immediately before
 * materializing, so ~24h is the normal age; 48h means that symbol's refresh
 * failed at least once (rate limit, delisting) and the cached price can no
 * longer stand in for today's.
 */
export const DCA_PRICE_MAX_AGE_MS = 48 * 60 * 60 * 1000;

/** Minimum client-side cooldown after any manual refresh attempt. */
export const CLIENT_REFRESH_COOLDOWN_MS = 15_000;

// Allow for a normal weekend between price updates.
export const PRICE_STALE_MS = 72 * 60 * 60 * 1000;

export function getStaleQuotes(
  quotes: { symbol: string; updatedAt: string }[],
  now: number | null,
) {
  if (now === null) return [];
  return quotes.filter(({ updatedAt }) => now - Date.parse(updatedAt) > PRICE_STALE_MS);
}

// A delayed or closed market can keep returning the same trade. Gate network
// requests by the last successful sync of each holding, never by trade time.
export const BACKGROUND_REFRESH_MS = 5 * 60 * 1000;

export function needsQuoteRefresh(quotes: { updatedAt: string }[], missing: number, now: number) {
  return (
    missing > 0 ||
    quotes.some(({ updatedAt }) => now - Date.parse(updatedAt) >= BACKGROUND_REFRESH_MS)
  );
}
