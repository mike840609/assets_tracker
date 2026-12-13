"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { MobileComposition } from "./mobile-composition";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/currencies";
import { useTranslations, useLocale } from "next-intl";
import { usePrivacyMode } from "@/components/layout/privacy-mode-context";
import { useDensity } from "@/components/layout/density-context";
import { useCountUp } from "@/hooks/use-count-up";
import type { NetWorthSummary } from "@/lib/types";
import { TrendingUp, TrendingDown, Layers, Wallet } from "lucide-react";

const HIDDEN = "***";

/**
 * Currency value that prefers the full number but falls back to the compact
 * form (e.g. $1.2M) when the full digits would overflow the available width.
 * An invisible, out-of-flow sibling holds the full string so its natural width
 * can be compared against the container without affecting layout.
 */
function FitCurrency({
  amount,
  displayAmount = amount,
  prefix = "",
  currency,
  privacy,
  className,
}: {
  amount: number;
  displayAmount?: number;
  prefix?: string;
  currency: string;
  privacy: boolean;
  className?: string;
}) {
  const full = prefix + formatCurrency(amount, currency);
  const containerRef = useRef<HTMLParagraphElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [fits, setFits] = useState(true);

  useLayoutEffect(() => {
    if (privacy) return;
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;
    const check = () => setFits(measure.offsetWidth <= container.clientWidth);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(container);
    return () => ro.disconnect();
  }, [full, privacy]);

  return (
    <p ref={containerRef} className={className} title={privacy ? undefined : full}>
      {privacy ? HIDDEN : prefix + formatCurrency(displayAmount, currency, !fits)}
      {!privacy && (
        <span
          ref={measureRef}
          aria-hidden
          className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap"
        >
          {full}
        </span>
      )}
    </p>
  );
}

export function NetWorthCard({
  summary,
  previousNetWorth,
  previousSnapshotDate,
  secondaryCurrency,
  secondaryRate,
}: {
  summary: NetWorthSummary;
  previousNetWorth?: number;
  previousSnapshotDate?: string;
  secondaryCurrency?: string | null;
  secondaryRate?: number;
}) {
  const { totalAssets, totalLiabilities, netWorth, baseCurrency } = summary;
  const t = useTranslations("netWorthCard");
  const locale = useLocale();
  const { privacyMode } = usePrivacyMode({ maskUntilReady: true });
  const { density } = useDensity();
  const isCompact = density === "compact";

  const animatedNetWorth = useCountUp(netWorth, 600);

  const delta = previousNetWorth !== undefined ? netWorth - previousNetWorth : null;
  const pct =
    delta !== null && previousNetWorth !== undefined && previousNetWorth !== 0
      ? (delta / Math.abs(previousNetWorth)) * 100
      : null;

  const isPositive = delta !== null && delta >= 0;
  const deltaColor =
    delta === null ? "" : isPositive ? "text-[var(--gain-ink)]" : "text-[var(--loss-ink)]";
  const bgDeltaColor =
    delta === null ? "" : isPositive ? "bg-[var(--gain)]/10" : "bg-[var(--loss)]/10";
  const deltaSign = delta !== null && delta > 0 ? "+" : "";
  const snapshotLabel = previousSnapshotDate
    ? new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" }).format(
        new Date(previousSnapshotDate),
      )
    : null;
  const meshClass =
    delta === null ? "hero-mesh-neutral" : isPositive ? "hero-mesh-positive" : "hero-mesh-negative";

  const hasChange = delta !== null && pct !== null;
  const assetCount = summary.accounts.filter((a) => a.type === "ASSET").length;
  const liabilityCount = summary.accounts.filter((a) => a.type === "LIABILITY").length;
  const secondaryValue = (amount: number, className = "") => {
    if (!secondaryCurrency) return null;
    const styles = `relative truncate text-xs text-muted-foreground tabular-nums ${className}`;
    return secondaryRate === undefined ? (
      <p className={styles}>{privacyMode ? HIDDEN : `— ${secondaryCurrency}`}</p>
    ) : (
      <FitCurrency
        amount={amount * secondaryRate}
        currency={secondaryCurrency}
        privacy={privacyMode}
        className={styles}
      />
    );
  };
  const padding = isCompact ? "p-2.5 sm:p-3" : "p-4 sm:p-6";

  return (
    <div
      data-testid="net-worth-card"
      className={`grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-x-3 max-md:relative max-md:overflow-hidden max-md:rounded-2xl max-md:border max-md:border-border/50 max-md:bg-card max-md:shadow-sm md:grid-cols-2 md:p-0 lg:grid-cols-4 ${padding} ${isCompact ? "md:gap-3" : "md:gap-6"} animate-in fade-in slide-in-from-bottom-4 motion-normal fill-mode-both`}
    >
      {/* Primary Hero Metric: Net Worth — spans half the row on desktop so it
          leads the hierarchy by footprint, not just styling */}
      <Card className="max-md:contents max-md:after:hidden md:col-span-2 glass card-gradient rounded-2xl overflow-hidden shadow-sm relative min-w-0">
        <div className={privacyMode ? "hero-mesh-neutral" : meshClass} />
        <div className="net-worth-card-accent hidden md:block absolute inset-x-0 bottom-0 h-1 opacity-100 transition-opacity" />
        <CardContent
          className={`${padding} max-md:p-0 h-full flex flex-col justify-center min-w-0 relative z-10`}
        >
          <div className="flex items-center gap-2.5 max-md:gap-1.5 mb-1.5 whitespace-nowrap overflow-hidden">
            <div className="h-8 w-8 max-md:hidden rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
              <Layers className="h-4 w-4" />
            </div>
            <p className="text-xs sm:text-sm font-medium text-muted-foreground truncate">
              {t("netWorth")}
            </p>
            <span className="ml-auto text-xs font-medium text-muted-foreground">
              {baseCurrency}
            </span>
          </div>
          <FitCurrency
            amount={netWorth}
            displayAmount={animatedNetWorth}
            currency={baseCurrency}
            privacy={privacyMode}
            className="relative text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground tracking-[-0.02em] mt-1 whitespace-nowrap tabular-nums truncate"
          />
          {secondaryValue(netWorth, "mt-1")}
          {hasChange && privacyMode && (
            <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
              <span className="rounded-full bg-muted px-2.5 py-1">{HIDDEN}</span>
              <span>{HIDDEN}</span>
            </div>
          )}
          {hasChange && !privacyMode && (
            <div className="mt-3">
              <div className="flex items-center gap-2 max-md:gap-1">
                <div
                  className={`inline-flex items-center gap-1.5 px-2.5 max-md:px-1.5 max-md:gap-1 py-1 rounded-full text-xs font-semibold ${bgDeltaColor} ${deltaColor} min-w-0 cursor-default tabular-nums`}
                >
                  {isPositive ? (
                    <TrendingUp className="h-3.5 w-3.5 max-[360px]:hidden shrink-0" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5 max-[360px]:hidden shrink-0" />
                  )}
                  <FitCurrency
                    amount={delta}
                    currency={baseCurrency}
                    prefix={deltaSign}
                    privacy={privacyMode}
                    className="relative truncate"
                  />
                </div>
                <span className={`shrink-0 text-xs font-semibold tabular-nums ${deltaColor}`}>
                  {deltaSign}
                  {pct.toFixed(2)}%
                </span>
              </div>
            </div>
          )}
          {hasChange && snapshotLabel && (
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {t("sinceSnapshot", { date: snapshotLabel })}
            </p>
          )}
        </CardContent>
      </Card>

      {/* On mobile the totals share a divided right column. At md they
          participate directly in the original three-card grid. */}
      <div className="relative grid min-w-0 grid-rows-2 border-l border-foreground/15 pl-3 text-right md:contents md:text-left">
        {[
          {
            label: t("totalAssets"),
            amount: totalAssets,
            count: assetCount,
            Icon: Wallet,
            color: "text-[var(--gain-ink)]",
            mobileLayout: "max-md:pb-2",
          },
          {
            label: t("totalLiabilities"),
            amount: totalLiabilities,
            count: liabilityCount,
            Icon: TrendingDown,
            color: "text-[var(--loss-ink)]",
            mobileLayout: "max-md:border-t max-md:border-foreground/15 max-md:pt-2",
          },
        ].map(({ label, amount, count, Icon, color, mobileLayout }) => (
          <Card key={label} className="min-w-0 rounded-2xl bg-muted/30 max-md:contents">
            <CardContent
              className={`${padding} max-md:p-0 ${mobileLayout} h-full flex flex-col justify-center min-w-0`}
            >
              <div className="flex items-center max-md:justify-end gap-2 md:mb-1 whitespace-nowrap overflow-hidden">
                <Icon className={`hidden md:block h-4 w-4 shrink-0 ${color}`} />
                <p className="text-xs md:text-sm font-medium text-muted-foreground truncate">
                  {label}
                </p>
              </div>
              <FitCurrency
                amount={amount}
                currency={baseCurrency}
                privacy={privacyMode}
                className={`relative text-base md:text-2xl font-semibold ${color} md:mt-1 whitespace-nowrap tabular-nums truncate`}
              />
              {secondaryValue(amount)}
              {!isCompact && (
                <p className="hidden md:block mt-2 truncate text-[11px] text-muted-foreground">
                  {t("accountCount", { count })}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      <MobileComposition
        assets={totalAssets}
        liabilities={totalLiabilities}
        privacy={privacyMode}
      />
    </div>
  );
}
