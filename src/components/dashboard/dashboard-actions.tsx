"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { BACKGROUND_REFRESH_MS, needsQuoteRefresh } from "@/lib/refresh-policy";
import { getCooldownRemainingMs } from "@/lib/refresh-client";
import type { MarketFreshness } from "@/lib/services/market-freshness";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";
import { hapticTick } from "@/lib/haptics";
import { useRefreshCooldown } from "@/hooks/use-refresh-cooldown";
import { FreshnessBadge } from "@/components/ui/freshness-badge";
import { MarketStatus, useMarketOnline } from "./market-status";
import { useDashboardRefresh } from "./dashboard-pull-refresh";

export function DashboardActions({
  lastSnapshotDate,
  ...freshness
}: MarketFreshness & { lastSnapshotDate: string | null }) {
  const t = useTranslations("dashboardActions");
  const { coolingDown, secondsLeft } = useRefreshCooldown();
  const { refreshing, refresh, backgroundRefresh, result } = useDashboardRefresh();
  const online = useMarketOnline();
  const lastAttempt = useRef(0);
  const checkQuotes = useEffectEvent(() => {
    if (
      !backgroundRefresh ||
      refreshing ||
      document.visibilityState !== "visible" ||
      !navigator.onLine
    )
      return;
    const now = Date.now();
    if (now - lastAttempt.current < BACKGROUND_REFRESH_MS || getCooldownRemainingMs() > 0) return;
    if (!needsQuoteRefresh(freshness.quotes, freshness.missing, now)) return;
    lastAttempt.current = now;
    void backgroundRefresh();
  });

  // Check on entry and resume only. A refresh, including a partial failure,
  // must never schedule another request just because the server re-rendered.
  useEffect(() => {
    checkQuotes();
    document.addEventListener("visibilitychange", checkQuotes);
    window.addEventListener("online", checkQuotes);
    return () => {
      document.removeEventListener("visibilitychange", checkQuotes);
      window.removeEventListener("online", checkQuotes);
    };
  }, []);

  return (
    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3 md:flex-auto md:justify-between">
      <div
        aria-live="polite"
        className="flex flex-wrap items-center gap-1.5 sm:gap-x-4 text-xs text-muted-foreground min-w-0"
      >
        <MarketStatus
          dashboard
          freshness={freshness}
          lastSnapshotDate={lastSnapshotDate}
          online={online}
          refreshing={refreshing}
          result={result}
        />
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
