"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Camera, Clock, RefreshCw, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { FX_RATES_STALE_MS, PRICE_STALE_MS, SNAPSHOT_STALE_MS } from "@/lib/refresh-policy";
import { formatRelativeTime, formatRelativeTimeShort } from "@/lib/format-relative-time";
import {
  getFreshnessClockServerSnapshot,
  getFreshnessClockSnapshot,
  refreshFreshnessClock,
  subscribeToFreshnessClock,
} from "@/lib/timer-lifecycles";

type FreshnessKind = "price" | "rates" | "snapshot";

interface FreshnessBadgeProps {
  timestamp: Date | string | null | undefined;
  kind: FreshnessKind;
  mobileShort?: boolean;
  /** De-emphasize routine timestamps without muting stale warnings. */
  subtle?: boolean;
  /** A recent timestamp can coexist with missing or stale quotes. */
  warning?: string;
  /**
   * Render nothing while the timestamp is fresh — the badge becomes a pure
   * warning signal. Hidden on SSR/first paint (`now` starts null) and appears
   * right after mount, so server and client markup always match.
   */
  showOnlyWhenStale?: boolean;
  className?: string;
}

export function FreshnessBadge({
  timestamp,
  kind,
  mobileShort = false,
  subtle = false,
  warning,
  showOnlyWhenStale = false,
  className,
}: FreshnessBadgeProps) {
  const t = useTranslations("freshness");
  const locale = useLocale();
  const hasTimestamp = Boolean(timestamp);
  const subscribe = useCallback(
    (listener: () => void) => (hasTimestamp ? subscribeToFreshnessClock(listener) : () => {}),
    [hasTimestamp],
  );
  const now = useSyncExternalStore(
    subscribe,
    getFreshnessClockSnapshot,
    getFreshnessClockServerSnapshot,
  );

  useEffect(() => {
    refreshFreshnessClock();
  }, [timestamp]);

  if (!timestamp) return null;

  // The server has no client clock yet. Never describe stale data as "now".
  const age = now === null ? "—" : formatRelativeTime(timestamp, locale, now);
  const shortAge = now === null ? "—" : formatRelativeTimeShort(timestamp, locale, now);
  // Prices refresh daily; older than 3 days reads as a trust caution (the 72h
  // window clears normal weekend gaps). FX rates use the shared 48h policy
  // threshold (two missed daily crons — Friday ECB rates stay stamped over
  // weekends). Snapshots use 48h — two missed daily crons is a real gap.
  const STALE_MS =
    kind === "rates" ? FX_RATES_STALE_MS : kind === "snapshot" ? SNAPSHOT_STALE_MS : PRICE_STALE_MS;
  const isStale = now !== null && now - new Date(timestamp).getTime() > STALE_MS;
  if (showOnlyWhenStale && !isStale) return null;
  const Icon =
    isStale || warning
      ? TriangleAlert
      : kind === "snapshot"
        ? Camera
        : kind === "rates"
          ? RefreshCw
          : Clock;
  const longKey =
    kind === "snapshot" ? "snapshot" : kind === "rates" ? "ratesUpdated" : "pricesUpdated";
  const shortKey =
    kind === "snapshot"
      ? "snapshotMobile"
      : kind === "rates"
        ? "ratesUpdatedMobile"
        : "pricesUpdatedMobile";
  // Full localized sentence ("Prices updated 3 days ago") — used as the accessible
  // name so screen readers always get the subject, even when the visible chip is
  // abbreviated to "Prices 3d" on mobile.
  const fullLabel = t(longKey, { age });
  const hint = kind === "snapshot" ? t("snapshotHint") : undefined;
  const tone =
    isStale || warning
      ? "border-warning/35 bg-warning/10 text-warning"
      : subtle
        ? "border-transparent bg-transparent text-muted-foreground px-0 sm:px-0"
        : kind === "snapshot"
          ? "border-border/70 bg-muted/30"
          : "border-primary/25 bg-primary/5 text-primary-ink";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 sm:px-2.5 sm:py-1 text-xs whitespace-nowrap",
        tone,
        className,
      )}
      title={hint}
      aria-label={warning ? `${fullLabel} · ${warning}` : fullLabel}
      aria-live="polite"
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {mobileShort ? (
        <>
          <span className="sm:hidden">{t(shortKey, { age: shortAge })}</span>
          <span className="hidden sm:inline">{fullLabel}</span>
        </>
      ) : (
        <span>{fullLabel}</span>
      )}
    </span>
  );
}
