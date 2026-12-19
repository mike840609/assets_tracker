"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { DetailPopover, DetailRow, TaiwanTime } from "./detail-popover";
import { BalanceComposition } from "./balance-composition";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/currencies";
import { useTranslations, useLocale } from "next-intl";
import { usePrivacyMode } from "@/components/layout/privacy-mode-context";
import { useDensity } from "@/components/layout/density-context";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { RollingNumber } from "./rolling-number";
import type { NetWorthSummary } from "@/lib/types";
import { TrendingUp, TrendingDown, Layers, Wallet } from "lucide-react";

const HIDDEN = "***";

/**
 * Currency value that prefers the full number but falls back to the compact
 * form (e.g. $1.2M) when the full digits would overflow the available width.
 * An invisible, out-of-flow sibling holds the full string so its natural width
 * can be compared against the container without affecting layout.
 */
export function FitCurrency({
  amount,
  animate = false,
  prefix = "",
  maxDecimals = 0,
  currency,
  privacy,
  className,
}: {
  amount: number;
  animate?: boolean;
  prefix?: string;
  maxDecimals?: number;
  currency: string;
  privacy: boolean;
  className?: string;
}) {
  const full = prefix + formatCurrency(amount, currency, { maxDecimals });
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
      ) : fits ? (
        full
      ) : (
        prefix + formatCurrency(amount, currency, { compact: true, maxDecimals })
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

  // After the privacy check, show the real total on the first mobile frame;
  // desktop rolls in from zero. Later changes roll only the digits that differ.
  return (
    <span ref={text}>
      <RollingNumber value={formatCurrency(amount, currency, compact)} rollIn={!mobile} />
    </span>
  );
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

  return (
    <Card
      data-testid="net-worth-card"
      className={`net-worth-summary relative grid min-w-0 grid-cols-[minmax(0,3fr)_minmax(6.5rem,2fr)] gap-x-3 gap-y-0 md:gap-x-6 md:rounded-2xl md:shadow-sm animate-in fade-in slide-in-from-bottom-4 motion-normal fill-mode-both ${isCompact ? "px-2.5 py-3 md:px-4" : "px-4 py-5 md:px-6 md:py-4"}`}
    >
      <div className={`max-md:hidden ${privacyMode ? "hero-mesh-neutral" : meshClass}`} />
      <CardContent className="relative flex min-w-0 flex-col justify-center px-0">
        <div className="flex items-center gap-1 max-[360px]:gap-0.5 md:gap-2.5 mb-[5px] md:mb-1.5 whitespace-nowrap overflow-hidden">
          <div className="h-8 w-8 max-md:mr-0.5 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
            <Layers className="h-4 w-4" />
          </div>
          <p className="text-xs md:text-sm font-medium text-muted-foreground truncate">
            {t("netWorth")}
          </p>
          <span aria-hidden="true" className="text-xs text-muted-foreground">
            ·
          </span>
          <span className="text-xs font-medium text-muted-foreground">{baseCurrency}</span>
        </div>
        <FitCurrency
          amount={netWorth}
          animate
          currency={baseCurrency}
          privacy={privacyMode}
          className="relative text-[28px] max-md:leading-9 md:text-3xl lg:text-4xl font-bold text-foreground tracking-[-0.02em] mt-1 whitespace-nowrap tabular-nums truncate"
        />
        {secondaryValue(netWorth, "mt-1")}
        {hasChange && (
          <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1 md:mt-3">
            {privacyMode ? (
              <div className="flex items-center gap-1 md:gap-2 text-xs text-muted-foreground">
                <span className="rounded-full md:bg-muted md:px-2.5 md:py-1">{HIDDEN}</span>
                <span>{HIDDEN}</span>
              </div>
            ) : (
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
            )}
            {snapshotLabel && (
              <p className="max-md:sr-only text-xs text-muted-foreground">
                {t("sinceSnapshot", { date: snapshotLabel })}
              </p>
            )}
          </div>
        )}
      </CardContent>

      <div className="relative grid min-w-0 self-center gap-6 text-right md:gap-4">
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
          <CardContent key={label} className="flex min-w-0 flex-col justify-center px-0">
            <div className="flex items-center justify-end gap-1 md:gap-1.5 whitespace-nowrap overflow-hidden">
              <Icon className={`size-3.5 md:size-4 shrink-0 ${color}`} />
              <p className="text-xs md:text-sm font-medium text-muted-foreground truncate">
                <span className="md:hidden">{mobileLabel}</span>
                <span className="hidden md:inline">{label}</span>
              </p>
              <span className="min-w-4 shrink-0 rounded-[5px] bg-foreground/[0.06] px-1 text-center text-[11px] leading-4 font-medium text-muted-foreground tabular-nums">
                <span aria-hidden="true">{count}</span>
                <span className="sr-only">{t("accountCount", { count })}</span>
              </span>
            </div>
            <FitCurrency
              amount={amount}
              currency={baseCurrency}
              privacy={privacyMode}
              className={`relative text-base md:text-xl font-semibold ${color} whitespace-nowrap tabular-nums truncate`}
            />
            {secondaryValue(amount)}
          </CardContent>
        ))}
      </div>
      <BalanceComposition
        assets={totalAssets}
        liabilities={totalLiabilities}
        privacy={privacyMode}
      />
    </Card>
  );
}
