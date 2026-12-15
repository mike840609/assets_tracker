"use client";

import { useSyncExternalStore } from "react";
import { RefreshCw, Clock, TriangleAlert, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";
import { hapticTick } from "@/lib/haptics";
import { useRefreshCooldown } from "@/hooks/use-refresh-cooldown";
import { FreshnessBadge } from "@/components/ui/freshness-badge";
import { DetailPopover, DetailRow, TaiwanTime } from "./detail-popover";
import { useDashboardRefresh } from "./dashboard-pull-refresh";

function subscribeOnline(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

interface DashboardActionsProps {
  lastPriceUpdate: string | null;
  lastExchangeRateUpdate: string | null;
  lastSnapshotDate: string | null;
  missing: number;
}

export function DashboardActions({
  lastPriceUpdate,
  lastExchangeRateUpdate,
  lastSnapshotDate,
  missing,
}: DashboardActionsProps) {
  const t = useTranslations("dashboardActions");
  const { coolingDown, secondsLeft } = useRefreshCooldown();
  const { refreshing, refresh, result } = useDashboardRefresh();
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  const partial = result?.status === "updated" && result.failed !== 0;
  const ratesFailed = result && result.status !== "error" && result.ratesFetchFailed;
  function quoteWarning() {
    if (result?.status === "error") return t("error");
    if (partial)
      return result.failed === null ? t("partial") : t("failedCount", { count: result.failed });
    return missing ? t("missing", { count: missing }) : null;
  }
  const warning = quoteWarning();
  const alert = warning ?? (ratesFailed ? t("fxWarning") : null);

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
    if (alert)
      return (
        <span className="inline-flex items-center gap-1 text-warning">
          <TriangleAlert className={icon} />
          {alert}
        </span>
      );
    if (lastPriceUpdate)
      return <FreshnessBadge kind="price" timestamp={lastPriceUpdate} mobileShort subtle />;
    if (lastExchangeRateUpdate)
      return <FreshnessBadge kind="rates" timestamp={lastExchangeRateUpdate} mobileShort subtle />;
    return (
      <span className="inline-flex items-center gap-1">
        <Clock className={icon} />
        {t("noPriceData")}
      </span>
    );
  }

  return (
    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3 md:flex-auto md:justify-between">
      <div
        aria-live="polite"
        className="flex flex-wrap items-center gap-1.5 sm:gap-x-4 text-xs text-muted-foreground min-w-0"
      >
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
          <DetailRow label={t("snapshotLabel")}>
            <TaiwanTime value={lastSnapshotDate} />
          </DetailRow>
          {result?.status === "updated" && (
            <DetailRow separated label={t("lastRefresh")}>
              {t("updatedCount", { count: result.prices })}
            </DetailRow>
          )}
          {warning && (
            <div className="text-warning">
              <dt className="sr-only">{t("freshnessTitle")}</dt>
              <dd>{warning}</dd>
            </div>
          )}
          {ratesFailed && (
            <div className="text-warning">
              <dt className="sr-only">{t("rates")}</dt>
              <dd>{t("ratesRefreshFailed")}</dd>
            </div>
          )}
        </DetailPopover>
        {lastSnapshotDate && (
          <FreshnessBadge
            kind="snapshot"
            timestamp={lastSnapshotDate}
            mobileShort
            showOnlyWhenStale
          />
        )}
      </div>

      <div className="hidden md:flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            hapticTick();
            void refresh();
          }}
          disabled={!online || refreshing || coolingDown}
          title={coolingDown ? t("cooldownWait", { seconds: secondsLeft }) : undefined}
          className="gap-2 rounded-full px-5 border-primary/20 bg-primary/5 hover:bg-primary/15 text-primary hover:text-primary transition-all shadow-sm hover:shadow"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          {refreshing ? t("refreshing") : t("refreshPrices")}
        </Button>
      </div>
    </div>
  );
}
