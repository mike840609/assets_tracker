"use client";

import { useSyncExternalStore } from "react";
import { Clock, RefreshCw, TriangleAlert, WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { FreshnessBadge } from "@/components/ui/freshness-badge";
import { onlyWatchlistFailed, type RefreshResult } from "@/lib/refresh-client";
import { getStaleQuotes } from "@/lib/refresh-policy";
import type { MarketFreshness } from "@/lib/services/market-freshness";
import {
  getFreshnessClockServerSnapshot,
  getFreshnessClockSnapshot,
  subscribeToFreshnessClock,
} from "@/lib/timer-lifecycles";
import { DetailPopover, DetailRow, TaiwanTime } from "./detail-popover";

function subscribeOnline(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

export function useMarketOnline() {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

export function MarketStatus({
  freshness: { lastPriceUpdate, quotes, missing, lastExchangeRateUpdate },
  lastSnapshotDate,
  result,
  online,
  refreshing,
  dashboard = false,
}: {
  freshness: MarketFreshness;
  lastSnapshotDate?: string | null;
  result: RefreshResult | null;
  online: boolean;
  refreshing: boolean;
  dashboard?: boolean;
}) {
  const t = useTranslations("dashboardActions");
  const now = useSyncExternalStore(
    subscribeToFreshnessClock,
    getFreshnessClockSnapshot,
    getFreshnessClockServerSnapshot,
  );
  const stale = getStaleQuotes(quotes, now);
  const marketTimes = quotes
    .filter(({ quotedAt, delayMinutes }) => quotedAt || delayMinutes)
    .sort(
      (a, b) => (b.delayMinutes ?? 0) - (a.delayMinutes ?? 0) || a.symbol.localeCompare(b.symbol),
    );
  const ratesFailed = result?.ratesFetchFailed;
  const failed = result?.status === "updated" ? (result.failedHoldings ?? result.failed) : 0;
  const error = result?.status === "error" && !onlyWatchlistFailed(result);
  const warnings = [
    error && t("error"),
    failed === null ? t("partial") : failed > 0 && t("failedCount", { count: failed }),
    missing > 0 && t("missing", { count: missing }),
    ratesFailed && t("ratesRefreshFailed"),
  ].filter((message): message is string => !!message);
  const staleLabel = stale.length ? t("staleQuotes", { count: stale.length }) : undefined;
  const warning = error ? t("error") : (staleLabel ?? warnings[0]);

  function badge() {
    const icon = "size-3 shrink-0";
    if (!online)
      return (
        <span className="inline-flex items-center gap-1 text-warning">
          <WifiOff className={icon} />
          {t("offline")}
        </span>
      );
    if (refreshing)
      return (
        <span className="inline-flex items-center gap-1">
          <RefreshCw className={icon + " motion-safe:animate-spin"} />
          {t("refreshing")}
        </span>
      );
    if (!error && lastPriceUpdate)
      return (
        <FreshnessBadge
          kind="price"
          timestamp={lastPriceUpdate}
          mobileShort={dashboard}
          subtle={dashboard}
          warning={warning}
        />
      );
    if (warning)
      return (
        <span className="inline-flex items-center gap-1 text-warning">
          <TriangleAlert className={icon} />
          {ratesFailed && !missing && !error ? t("fxWarning") : warning}
        </span>
      );
    if (dashboard && lastExchangeRateUpdate)
      return <FreshnessBadge kind="rates" timestamp={lastExchangeRateUpdate} mobileShort subtle />;
    return (
      <span className="inline-flex items-center gap-1">
        <Clock className={icon} />
        {t("noPriceData")}
      </span>
    );
  }

  return (
    <DetailPopover
      id="market"
      title={t("freshnessTitle")}
      trigger={badge()}
      className="inline-flex items-center"
    >
      <DetailRow label={t("prices")}>
        <TaiwanTime value={lastPriceUpdate} />
      </DetailRow>
      <DetailRow label={t("rates")}>
        <TaiwanTime value={lastExchangeRateUpdate} />
      </DetailRow>
      {dashboard && (
        <DetailRow label={t("snapshotLabel")}>
          <TaiwanTime value={lastSnapshotDate} />
        </DetailRow>
      )}
      {result?.status === "updated" && (
        <DetailRow separated label={t("lastRefresh")}>
          {t("updatedCount", { count: result.prices })}
        </DetailRow>
      )}
      {warnings.map((message) => (
        <div key={message} className="text-warning">
          <dt className="sr-only">{t("freshnessTitle")}</dt>
          <dd>{message}</dd>
        </div>
      ))}
      {staleLabel && (
        <div className="space-y-2 border-t pt-2">
          <dt className="flex items-center gap-1 font-medium text-warning">
            <TriangleAlert aria-hidden="true" className="size-3.5" />
            {staleLabel}
          </dt>
          {stale.map(({ symbol, updatedAt }) => (
            <dd key={symbol} className="flex items-baseline justify-between gap-3">
              <span className="font-medium [overflow-wrap:anywhere]">{symbol}</span>
              <span className="shrink-0 text-muted-foreground">
                <TaiwanTime value={updatedAt} />
              </span>
            </dd>
          ))}
        </div>
      )}
      {marketTimes.length > 0 && (
        <div className="space-y-2 border-t pt-2">
          <dt className="font-medium">{t("quoteTimes")}</dt>
          {marketTimes.map(({ symbol, quotedAt, delayMinutes }) => (
            <dd key={symbol} className="flex items-baseline justify-between gap-2">
              <span className="font-medium [overflow-wrap:anywhere]">{symbol}</span>
              <span className="shrink-0 text-right">
                <TaiwanTime value={quotedAt} />
                {delayMinutes != null && delayMinutes > 0 && (
                  <span className="block text-muted-foreground">
                    {t("quoteDelay", { minutes: delayMinutes })}
                  </span>
                )}
              </span>
            </dd>
          ))}
        </div>
      )}
    </DetailPopover>
  );
}
