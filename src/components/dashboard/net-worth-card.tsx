"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { DetailPopover, DetailRow, TaiwanTime } from "./detail-popover";
import { MobileComposition } from "./mobile-composition";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/currencies";
import { useTranslations, useLocale } from "next-intl";
import { usePrivacyMode } from "@/components/layout/privacy-mode-context";
import { useDensity } from "@/components/layout/density-context";
import { useIsMobile } from "@/hooks/use-is-mobile";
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
  animate = false,
  prefix = "",
  currency,
  privacy,
  className,
}: {
  amount: number;
  animate?: boolean;
  prefix?: string;
  currency: string;
  privacy: boolean;
  className?: string;
}) {
  const full = prefix + formatCurrency(amount, currency);
  const containerRef = useRef<HTMLSpanElement>(null);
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
    <span
      ref={containerRef}
      className={`block ${className ?? ""}`}
      title={privacy ? undefined : full}
    >
      {privacy ? (
        HIDDEN
      ) : animate ? (
        <AnimatedTotal amount={amount} currency={currency} compact={!fits} />
      ) : (
        prefix + formatCurrency(amount, currency, !fits)
      )}
      {!privacy && (
        <span
          ref={measureRef}
          aria-hidden
          className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap"
        >
          {full}
        </span>
      )}
    </span>
  );
}

// This client-only flag lasts until a full reload. Never persist the balance.
// Mount only after the privacy check; each animation frame updates just the text.
let shownOnMobile = false;

function AnimatedTotal({
  amount,
  currency,
  compact,
}: {
  amount: number;
  currency: string;
  compact: boolean;
}) {
  const mobile = useIsMobile();
  // After the privacy check, show the real total on the first mobile frame.
  // Subsequent balance changes still animate from the previous value.
  const value = useCountUp(amount, mobile ? 400 : 600, mobile ? amount : 0);
  const text = useRef<HTMLSpanElement>(null);

  // Next.js may restore the same hidden page. Layout effects reconnect in
  // that case even though the initial state and the DOM are preserved.
  useLayoutEffect(() => {
    if (!mobile) return;
    const returning = shownOnMobile;
    shownOnMobile = true;
    if (!returning || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fade = text.current?.animate?.(
      { opacity: [0, 1] },
      { duration: 150, easing: "ease-out" },
    );
    return () => fade?.cancel();
  }, [mobile]);

  return <span ref={text}>{formatCurrency(value, currency, compact)}</span>;
}

export function NetWorthCard({
  summary,
  previousNetWorth,
  previousSnapshotDate,
  snapshotCreatedAt,
  snapshotValue,
  secondaryCurrency,
  secondaryRate,
}: {
  summary: NetWorthSummary;
  previousNetWorth?: number;
  previousSnapshotDate?: string;
  snapshotCreatedAt?: string;
  snapshotValue?: number;
  secondaryCurrency?: string | null;
  secondaryRate?: number;
}) {
  const { totalAssets, totalLiabilities, netWorth, baseCurrency } = summary;
  const t = useTranslations("netWorthCard");
  const locale = useLocale();
  const { privacyMode } = usePrivacyMode();
  const { density } = useDensity();
  const isCompact = density === "compact";

  const delta = previousNetWorth !== undefined ? netWorth - previousNetWorth : null;
  const pct =
    delta !== null && previousNetWorth !== undefined && previousNetWorth !== 0
      ? (delta / Math.abs(previousNetWorth)) * 100
      : null;

  const isPositive = delta !== null && delta >= 0;
  const deltaColor =
    delta === null ? "" : isPositive ? "text-[var(--gain-ink)]" : "text-[var(--loss-ink)]";
  const bgDeltaColor =
    delta === null ? "" : isPositive ? "md:bg-[var(--gain)]/10" : "md:bg-[var(--loss)]/10";
  const deltaSign = delta !== null && delta > 0 ? "+" : "";
  const snapshotLabel = previousSnapshotDate
    ? new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" }).format(
        new Date(previousSnapshotDate),
      )
    : null;
  const meshClass =
    delta === null ? "hero-mesh-neutral" : isPositive ? "hero-mesh-positive" : "hero-mesh-negative";

  const hasChange = previousNetWorth !== undefined && delta !== null && pct !== null;
  const adjustment =
    previousNetWorth !== undefined && snapshotValue !== undefined
      ? previousNetWorth - snapshotValue
      : 0;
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
      className={`net-worth-summary grid grid-cols-[minmax(0,3fr)_minmax(6.5rem,2fr)] gap-x-3 max-md:relative max-md:overflow-hidden max-md:rounded-xl max-md:ring-1 max-md:ring-foreground/10 md:grid-cols-2 md:p-0 lg:grid-cols-4 ${isCompact ? "px-2.5 py-3 md:gap-3" : "px-4 py-5 md:gap-6"} animate-in fade-in slide-in-from-bottom-4 motion-normal fill-mode-both`}
    >
      {/* Primary Hero Metric: Net Worth — spans half the row on desktop so it
          leads the hierarchy by footprint, not just styling */}
      <Card className="max-md:contents max-md:after:hidden md:col-span-2 glass card-gradient rounded-2xl overflow-hidden shadow-sm relative min-w-0">
        <div className={`max-md:hidden ${privacyMode ? "hero-mesh-neutral" : meshClass}`} />
        <div className="net-worth-card-accent hidden md:block absolute inset-x-0 bottom-0 h-1 opacity-100 transition-opacity" />
        <CardContent
          className={`${padding} max-md:p-0 h-full flex flex-col justify-center min-w-0 relative z-10`}
        >
          <div className="flex items-center gap-1 max-[360px]:gap-0.5 md:gap-2.5 mb-[5px] md:mb-1.5 whitespace-nowrap overflow-hidden">
            <div className="h-8 w-8 max-md:mr-0.5 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
              <Layers className="h-4 w-4" />
            </div>
            <p className="text-xs md:text-sm font-medium text-muted-foreground truncate">
              {t("netWorth")}
            </p>
            <span aria-hidden="true" className="md:hidden text-xs text-muted-foreground">
              ·
            </span>
            <span className="md:ml-auto text-xs font-medium text-muted-foreground">
              {baseCurrency}
            </span>
          </div>
          <FitCurrency
            amount={netWorth}
            animate
            currency={baseCurrency}
            privacy={privacyMode}
            className="relative text-[28px] max-md:leading-9 md:text-3xl lg:text-4xl font-bold text-foreground tracking-[-0.02em] mt-1 whitespace-nowrap tabular-nums truncate"
          />
          {secondaryValue(netWorth, "mt-1")}
          {hasChange && privacyMode && (
            <div className="mt-3.5 md:mt-3 flex items-center gap-1 md:gap-2 text-xs text-muted-foreground">
              <span className="rounded-full md:bg-muted md:px-2.5 md:py-1">{HIDDEN}</span>
              <span>{HIDDEN}</span>
            </div>
          )}
          {hasChange && !privacyMode && (
            <div className="mt-3.5 md:mt-3">
              <DetailPopover
                id="delta"
                title={t("comparison")}
                className="flex max-w-full items-center gap-2 max-md:gap-1"
                trigger={
                  <>
                    <span
                      className={`inline-flex items-center gap-1.5 md:px-2.5 md:py-1 rounded-full text-xs font-semibold ${bgDeltaColor} ${deltaColor} min-w-0 tabular-nums`}
                    >
                      {isPositive ? (
                        <TrendingUp className="h-3.5 w-3.5 max-md:hidden shrink-0" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3.5 max-md:hidden shrink-0" />
                      )}
                      <FitCurrency
                        amount={delta}
                        currency={baseCurrency}
                        prefix={deltaSign}
                        privacy={privacyMode}
                        className="relative truncate"
                      />
                    </span>
                    <span className={`shrink-0 text-xs font-semibold tabular-nums ${deltaColor}`}>
                      <span className="md:hidden">(</span>
                      {deltaSign}
                      {pct.toFixed(2)}%<span className="md:hidden">)</span>
                    </span>
                  </>
                }
              >
                <DetailRow label={t("snapshotTime")}>
                  <TaiwanTime value={snapshotCreatedAt} />
                </DetailRow>
                <DetailRow label={t("snapshotValue")}>
                  {formatCurrency(snapshotValue ?? previousNetWorth, baseCurrency)}
                </DetailRow>
                {adjustment !== 0 && (
                  <>
                    <DetailRow label={t("adjustment")}>
                      {adjustment > 0 ? "+" : ""}
                      {formatCurrency(adjustment, baseCurrency)}
                    </DetailRow>
                    <DetailRow label={t("adjustedBaseline")}>
                      {formatCurrency(previousNetWorth, baseCurrency)}
                    </DetailRow>
                  </>
                )}
                <DetailRow label={t("currentValue")}>
                  {formatCurrency(netWorth, baseCurrency)}
                </DetailRow>
                <DetailRow separated label={t("difference")}>
                  <span className={deltaColor}>
                    {deltaSign}
                    {formatCurrency(delta, baseCurrency)} ({deltaSign}
                    {pct.toFixed(2)}%)
                  </span>
                </DetailRow>
              </DetailPopover>
            </div>
          )}
          {hasChange && snapshotLabel && (
            <p className="max-md:sr-only mt-1.5 text-[11px] text-muted-foreground">
              {t("sinceSnapshot", { date: snapshotLabel })}
            </p>
          )}
        </CardContent>
      </Card>

      {/* On mobile the totals share the right column. At md they
          participate directly in the original three-card grid. */}
      <div className="relative grid min-w-0 self-center gap-6 text-right md:contents md:text-left">
        {[
          {
            label: t("totalAssets"),
            mobileLabel: t("assets"),
            amount: totalAssets,
            count: assetCount,
            Icon: Wallet,
            color: "text-[var(--gain-ink)]",
          },
          {
            label: t("totalLiabilities"),
            mobileLabel: t("liabilities"),
            amount: totalLiabilities,
            count: liabilityCount,
            Icon: TrendingDown,
            color: "text-[var(--loss-ink)]",
          },
        ].map(({ label, mobileLabel, amount, count, Icon, color }) => (
          <Card key={label} className="min-w-0 rounded-2xl bg-muted/30 max-md:contents">
            <CardContent
              className={`${padding} max-md:p-0 h-full flex flex-col justify-center min-w-0`}
            >
              <div className="flex items-center max-md:justify-end gap-1 md:gap-2 md:mb-1 whitespace-nowrap overflow-hidden">
                <Icon className={`size-3.5 md:size-4 shrink-0 ${color}`} />
                <p className="text-xs md:text-sm font-medium text-muted-foreground truncate">
                  <span className="md:hidden">{mobileLabel}</span>
                  <span className="hidden md:inline">{label}</span>
                </p>
                <span className="min-w-4 shrink-0 rounded-[5px] bg-foreground/[0.06] px-1 text-center text-[11px] leading-4 font-medium text-muted-foreground tabular-nums md:hidden">
                  <span aria-hidden="true">{count}</span>
                  <span className="sr-only">{t("accountCount", { count })}</span>
                </span>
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
