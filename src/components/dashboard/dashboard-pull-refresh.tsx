"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { refreshMarketData, onlyWatchlistFailed, type RefreshResult } from "@/lib/refresh-client";
import { PullToRefresh } from "@/components/layout/pull-to-refresh";

type RefreshState = {
  refresh: () => Promise<void>;
  backgroundRefresh: (() => Promise<void>) | null;
  refreshing: boolean;
  result: RefreshResult | null;
};

const RefreshContext = createContext<RefreshState | null>(null);
export function useDashboardRefresh() {
  const state = useContext(RefreshContext);
  if (!state) throw new Error("Dashboard refresh provider missing");
  return state;
}

// The pull gesture, command palette and desktop button share one result.
// A cooldown is not a new attempt and must not erase the previous warning.
export function DashboardPullRefresh({
  children,
  autoRefresh,
}: {
  children: React.ReactNode;
  autoRefresh: boolean;
}) {
  const router = useRouter();
  const t = useTranslations("dashboardActions");
  const [refreshing, setRefreshing] = useState(false);
  const [result, setResult] = useState<RefreshState["result"]>(null);
  const runRefresh = useCallback(
    async (background: boolean) => {
      if (refreshing) return;
      setRefreshing(true);
      const outcome = await refreshMarketData();
      setRefreshing(false);
      if (outcome.status !== "cooldown") setResult(outcome);
      if (background) {
        // Even "fresh" can mean another tab has updated the shared cache since
        // this page was saved by the service worker. Re-read it without a toast.
        if (outcome.status === "updated" || outcome.status === "fresh") router.refresh();
        return;
      }
      switch (outcome.status) {
        case "updated":
          if (onlyWatchlistFailed(outcome)) toast.warning(t("watchlistFailed"));
          else if (outcome.failed !== 0)
            toast.warning(
              outcome.failed === null ? t("partial") : t("failedCount", { count: outcome.failed }),
            );
          else if (!outcome.ratesFetchFailed)
            toast.success(t("refreshSuccess", { count: outcome.prices, rates: outcome.rates }));
          if (outcome.ratesFetchFailed) toast.warning(t("ratesRefreshFailed"));
          router.refresh();
          break;
        case "fresh":
          if (outcome.ratesFetchFailed) toast.warning(t("ratesRefreshFailed"));
          else toast.info(t("alreadyFresh", { seconds: outcome.retryAfterSeconds }));
          break;
        case "cooldown":
          toast.info(t("cooldownWait", { seconds: outcome.retryAfterSeconds }));
          break;
        case "error":
          if (onlyWatchlistFailed(outcome)) toast.warning(t("watchlistFailed"));
          else toast.error(t("refreshFailed"));
          break;
      }
    },
    [router, t, refreshing],
  );

  const refresh = useCallback(() => runRefresh(false), [runRefresh]);
  const backgroundRefresh = useCallback(() => runRefresh(true), [runRefresh]);

  useEffect(() => {
    const handler = () => void refresh();
    window.addEventListener("prices:refresh", handler);
    return () => window.removeEventListener("prices:refresh", handler);
  }, [refresh]);

  return (
    <RefreshContext.Provider
      value={{
        refresh,
        backgroundRefresh: autoRefresh ? backgroundRefresh : null,
        refreshing,
        result,
      }}
    >
      <PullToRefresh onRefresh={refresh}>{children}</PullToRefresh>
    </RefreshContext.Provider>
  );
}
