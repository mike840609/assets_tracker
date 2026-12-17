"use client";

import { CLIENT_REFRESH_COOLDOWN_MS } from "@/lib/refresh-policy";
import { isTotalPriceRefreshFailure, type PriceRefreshOutcome } from "@/lib/price-refresh-contract";

/**
 * Shared client-side entry point for the dashboard/settings "refresh market
 * data" action. Centralizes the single POST /api/refresh (prices + exchange
 * rates in one invocation) plus a module-level cooldown so every refresh
 * surface (button, pull-to-refresh, settings) shares one state.
 *
 * UX layer only — the server enforces its own freshness gate and per-user
 * rate limits regardless of what this module does.
 */

export type RefreshOutcome =
  // `ratesFetchFailed` marks a degraded success: prices refreshed (or were
  // fresh) but the external FX fetch failed, so conversions may use stale rates.
  | {
      status: "updated";
      prices: number;
      failed: number | null;
      failedHoldings?: number;
      rates: number;
      changed: number;
      ratesFetchFailed: boolean;
    }
  | { status: "fresh"; retryAfterSeconds: number; ratesFetchFailed: boolean }
  | { status: "cooldown"; retryAfterSeconds: number }
  | { status: "error"; failedHoldings?: number; ratesFetchFailed?: boolean };

export type RefreshResult = Exclude<RefreshOutcome, { status: "cooldown" }>;

// A watchlist-only failure belongs in refresh feedback, not the portfolio badge.
export function onlyWatchlistFailed(result: RefreshResult) {
  return (
    (result.status === "error" || (result.status === "updated" && result.failed !== 0)) &&
    result.failedHoldings === 0
  );
}

export const REFRESH_COOLDOWN_EVENT = "refresh:cooldown";

let cooldownUntil = 0;

export function getCooldownRemainingMs(): number {
  return Math.max(0, cooldownUntil - Date.now());
}

function setCooldown(untilMs: number) {
  if (untilMs <= cooldownUntil) return;
  cooldownUntil = untilMs;
  window.dispatchEvent(new CustomEvent(REFRESH_COOLDOWN_EVENT, { detail: { until: untilMs } }));
}

function parseRetryAfterSeconds(res: Response): number {
  const header = Number(res.headers.get("Retry-After"));
  return Number.isFinite(header) && header > 0
    ? Math.ceil(header)
    : Math.ceil(CLIENT_REFRESH_COOLDOWN_MS / 1000);
}

type RefreshPayload = {
  updated?: number;
  failed?: number;
  failedHoldings?: number;
  changed?: number;
  skippedFresh?: number | boolean;
  retryAfterSeconds?: number | null;
  fetchFailed?: boolean;
  outcome?: PriceRefreshOutcome;
};

export async function refreshMarketData(): Promise<RefreshOutcome> {
  const remainingMs = getCooldownRemainingMs();
  if (remainingMs > 0) {
    return { status: "cooldown", retryAfterSeconds: Math.ceil(remainingMs / 1000) };
  }

  // Floor cooldown immediately so a double-fire (pull + button) can't send a
  // second request while the first is in flight.
  setCooldown(Date.now() + CLIENT_REFRESH_COOLDOWN_MS);

  try {
    const res = await fetch("/api/refresh", { method: "POST" });

    if (res.status === 429) {
      const retryAfterSeconds = parseRetryAfterSeconds(res);
      setCooldown(Date.now() + retryAfterSeconds * 1000);
      return { status: "cooldown", retryAfterSeconds };
    }
    if (!res.ok) return { status: "error" };

    const {
      data: { prices: priceData, rates: ratesData },
    } = (await res.json()) as { data: { prices: RefreshPayload; rates: RefreshPayload } };

    const pricesUpdated = priceData.updated ?? 0;
    const ratesUpdated = ratesData.updated ?? 0;
    if (isTotalPriceRefreshFailure(priceData.outcome))
      return {
        status: "error",
        failedHoldings: priceData.failedHoldings,
        ratesFetchFailed: ratesData.fetchFailed || undefined,
      };
    const changed = (priceData.changed ?? pricesUpdated) + (ratesData.changed ?? ratesUpdated);
    const anySkipped = Boolean(priceData.skippedFresh) || Boolean(ratesData.skippedFresh);
    const ratesFetchFailed = Boolean(ratesData.fetchFailed);

    if (priceData.outcome === "deferred") {
      return {
        status: "cooldown",
        retryAfterSeconds:
          priceData.retryAfterSeconds ?? Math.ceil(CLIENT_REFRESH_COOLDOWN_MS / 1000),
      };
    }

    if (pricesUpdated === 0 && ratesUpdated === 0 && anySkipped) {
      // Earliest moment a retry would fetch *something* (prices have a much
      // shorter TTL than FX rates, so min — not max — is the honest hint).
      const hints = [priceData.retryAfterSeconds, ratesData.retryAfterSeconds].filter(
        (v): v is number => typeof v === "number" && v > 0,
      );
      const retryAfterSeconds = Math.max(
        hints.length > 0 ? Math.min(...hints) : 0,
        Math.ceil(CLIENT_REFRESH_COOLDOWN_MS / 1000),
      );
      setCooldown(Date.now() + retryAfterSeconds * 1000);
      return { status: "fresh", retryAfterSeconds, ratesFetchFailed };
    }

    return {
      status: "updated",
      prices: pricesUpdated,
      // Older API responses flag a partial refresh without an exact count.
      failed: priceData.outcome === "partial_success" ? (priceData.failed ?? null) : 0,
      failedHoldings: priceData.failedHoldings,
      rates: ratesUpdated,
      changed,
      ratesFetchFailed,
    };
  } catch {
    return { status: "error" };
  }
}
