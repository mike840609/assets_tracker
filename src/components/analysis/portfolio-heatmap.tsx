"use client";

import { useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, TriangleAlert } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { Treemap, type TreemapNode } from "recharts";
import { useDensity } from "@/components/layout/density-context";
import { usePrivacyMode } from "@/components/layout/privacy-mode-context";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useContainerSize, useContainerWidth } from "@/hooks/use-container-size";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { formatCurrency } from "@/lib/currencies";
import { cn } from "@/lib/utils";
import { ACCOUNT_HEATMAP_COLORS as HEATMAP_COLORS } from "@/lib/account-colors";
import type { NetWorthSummary } from "@/lib/types";

const HIDDEN = "***";
const CASH_ID = "cash";
const ACCOUNT_TILE_TONE = 70;
const CHILD_COLOR_MIX_TARGETS = [
  "var(--chart-8)",
  "var(--chart-9)",
  "var(--chart-2)",
  "var(--chart-7)",
  "var(--chart-3)",
  "var(--chart-4)",
];
const CHILD_COLOR_ACCOUNT_WEIGHTS = [88, 78, 68, 84, 74, 64, 92, 72];

type HeatmapNode = {
  id: string;
  name: string;
  value: number;
  color: string;
  kind: "account" | "holding" | "cash";
  accountId?: string;
  portfolioShare: number;
  accountShare?: number;
  tone?: number;
  unpricedCount?: number;
  children?: HeatmapNode[];
};

type RenderNode = TreemapNode & HeatmapNode;

type HeatmapTileProps = TreemapNode & {
  activeNodeId: string | null;
  compactLabels: boolean;
};

function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return "0.0%";
  return `${value.toFixed(value >= 10 ? 1 : 2)}%`;
}

function shorten(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(1, maxChars - 1))}...`;
}

function tileFill(color: string, active: boolean, tone = 64): string {
  const weight = Math.min(82, Math.max(34, tone + (active ? 8 : 0)));
  return `color-mix(in oklch, ${color} ${weight}%, var(--heatmap-tile-base))`;
}

function tintFill(color: string, weight = 14): string {
  return `color-mix(in oklch, ${color} ${weight}%, transparent)`;
}

function borderTint(color: string, weight = 34): string {
  return `color-mix(in oklch, ${color} ${weight}%, var(--border))`;
}

function toneFromShare(share: number, min = 42, max = 90): number {
  if (!Number.isFinite(share) || share <= 0) return min;
  const normalized = Math.min(1, Math.max(0, share / 100));
  return Number((min + (max - min) * normalized ** 0.82).toFixed(1));
}

function childColor(accountColor: string, childIndex: number, kind: "holding" | "cash"): string {
  if (kind === "cash") {
    return `color-mix(in oklch, ${accountColor} 44%, var(--muted-foreground))`;
  }

  const targets = CHILD_COLOR_MIX_TARGETS.filter((target) => target !== accountColor);
  const target = targets[childIndex % targets.length] ?? "var(--muted-foreground)";
  const accountWeight =
    CHILD_COLOR_ACCOUNT_WEIGHTS[childIndex % CHILD_COLOR_ACCOUNT_WEIGHTS.length] ?? 82;

  return `color-mix(in oklch, ${accountColor} ${accountWeight}%, ${target})`;
}

function nodeShare(node: HeatmapNode): number {
  return node.kind === "account" ? node.portfolioShare : (node.accountShare ?? 0);
}

function HeatmapTile(props: HeatmapTileProps) {
  const node = props as unknown as RenderNode;
  const x = Number(node.x ?? 0);
  const y = Number(node.y ?? 0);
  const width = Number(node.width ?? 0);
  const height = Number(node.height ?? 0);
  const isActive = node.id === props.activeNodeId;
  const showLabel = props.compactLabels ? width > 92 && height > 44 : width > 70 && height > 38;
  const showShare = !props.compactLabels && width > 98 && height > 58;
  const labelOffset = props.compactLabels ? 8 : 10;
  const maxChars = Math.max(3, Math.floor((width - labelOffset * 2) / 7));
  const share = nodeShare(node);

  if (!node.color || !Number.isFinite(node.value) || node.value <= 0) return null;

  const fill = tileFill(node.color, isActive, node.tone);

  return (
    <g style={{ cursor: "pointer" }}>
      <rect
        x={x}
        y={y}
        width={Math.max(0, width)}
        height={Math.max(0, height)}
        rx={0}
        ry={0}
        fill={fill}
      />
      {width > 2 && height > 2 && (
        <rect
          x={x + 0.5}
          y={y + 0.5}
          width={Math.max(0, width - 1)}
          height={Math.max(0, height - 1)}
          rx={0}
          ry={0}
          fill="none"
          stroke="var(--card)"
          strokeOpacity={0.58}
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      )}
      {isActive && width > 3 && height > 3 && (
        <rect
          x={x + 1.5}
          y={y + 1.5}
          width={Math.max(0, width - 3)}
          height={Math.max(0, height - 3)}
          rx={0}
          ry={0}
          fill="none"
          stroke={node.color}
          strokeOpacity={0.9}
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      )}
      {showLabel && (
        <text x={x + labelOffset} y={y + (props.compactLabels ? 18 : 19)} pointerEvents="none">
          <tspan fill="var(--heatmap-tile-label)" className="text-[11px] font-semibold">
            {shorten(node.name, maxChars)}
          </tspan>
          {showShare && (
            <tspan
              x={x + 10}
              y={y + 35}
              fill="var(--heatmap-tile-label-muted)"
              className="text-[10px] font-medium tabular-nums"
            >
              {formatPercent(share)}
            </tspan>
          )}
        </text>
      )}
    </g>
  );
}

function accountChildren(account: NetWorthSummary["accounts"][number], cashLabel: string) {
  const holdings = account.holdings
    .filter((holding) => (holding.marketValueInBaseCurrency ?? 0) > 0)
    .map((holding) => ({
      id: holding.id,
      name: holding.name || holding.symbol,
      value: holding.marketValueInBaseCurrency ?? 0,
      kind: "holding" as const,
    }))
    .sort((a, b) => b.value - a.value);

  const holdingsTotal = holdings.reduce((sum, holding) => sum + holding.value, 0);
  const cashValue = Math.max(0, account.totalValueInBaseCurrency - holdingsTotal);

  return [
    ...holdings,
    ...(cashValue > 0.01
      ? [
          {
            id: `${account.id}:${CASH_ID}`,
            name: cashLabel,
            value: cashValue,
            kind: "cash" as const,
          },
        ]
      : []),
  ];
}

export function PortfolioHeatmap({
  summary,
  fillHeight = false,
}: {
  summary: NetWorthSummary;
  /** Grow the treemap to fill the side-panel height (for fixed-height slots like the dashboard grid). */
  fillHeight?: boolean;
}) {
  const t = useTranslations("analysis");
  const { privacyMode } = usePrivacyMode();
  const { density } = useDensity();
  const isCompact = density === "compact";
  const isPhone = useIsMobile(640);
  const shouldReduceMotion = useReducedMotion();
  const chartSummaryId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const cardWidth = useContainerWidth(cardRef);
  const singleColumn = useIsMobile(1024);
  // The dashboard has a fixed-height slot beside allocation. Let the actual
  // card width (including sidebar changes) decide where the legend fits.
  const stacked = fillHeight && !singleColumn && cardWidth > 0 && cardWidth < 672;
  const chartRef = useRef<HTMLDivElement>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [activeNode, setActiveNode] = useState<HeatmapNode | null>(null);
  const { width: chartWidth, height: chartContainerHeight } = useContainerSize(chartRef);
  const hasVisibleSelection = selectedAccountId !== null;
  const baseChartHeight = useMemo(() => {
    if (chartWidth === 0) return isCompact ? 220 : 280;
    if (isPhone) {
      const ratio = hasVisibleSelection ? 0.52 : 0.5;
      return Math.max(168, Math.min(212, Math.round(chartWidth * ratio)));
    }
    if (chartWidth < 420) return Math.max(190, Math.round(chartWidth * 0.62));
    if (chartWidth < 760) return Math.max(240, Math.round(chartWidth * 0.55));
    return isCompact ? 220 : 280;
  }, [chartWidth, hasVisibleSelection, isCompact, isPhone]);
  // The compact legend shares the slot with the plot. Use the remaining
  // height, even when it is shorter than the standalone chart.
  const chartHeight =
    fillHeight && !singleColumn && chartContainerHeight > 0
      ? chartContainerHeight
      : baseChartHeight;

  const accounts = useMemo(() => {
    const assetAccounts = summary.accounts
      .filter((account) => account.type === "ASSET" && account.totalValueInBaseCurrency > 0)
      .sort((a, b) => b.totalValueInBaseCurrency - a.totalValueInBaseCurrency);
    // Shares are of the tiles drawn. summary.totalAssets nets in overdrawn asset
    // accounts, which would push the tile shares past 100%.
    const tileTotal = assetAccounts.reduce((sum, a) => sum + a.totalValueInBaseCurrency, 0);

    return assetAccounts.map((account, index) => {
      const children = accountChildren(account, t("heatmapCashLabel"));
      const childTotal = children.reduce((sum, child) => sum + child.value, 0);
      const color = HEATMAP_COLORS[index % HEATMAP_COLORS.length];
      const portfolioShare =
        tileTotal > 0 ? (account.totalValueInBaseCurrency / tileTotal) * 100 : 0;
      const unpricedCount = account.holdings.filter(
        (holding) => holding.currentPrice === null || holding.marketValueInBaseCurrency === null,
      ).length;

      return {
        id: account.id,
        name: account.name,
        value: account.totalValueInBaseCurrency,
        color,
        kind: "account" as const,
        tone: ACCOUNT_TILE_TONE,
        portfolioShare,
        unpricedCount,
        children: children.map((child, childIndex) => {
          const childPortfolioShare = tileTotal > 0 ? (child.value / tileTotal) * 100 : 0;
          const childAccountShare = childTotal > 0 ? (child.value / childTotal) * 100 : 0;

          return {
            ...child,
            accountId: account.id,
            color: childColor(color, childIndex, child.kind),
            tone: toneFromShare(childAccountShare, child.kind === "cash" ? 32 : 42, 90),
            portfolioShare: childPortfolioShare,
            accountShare: childAccountShare,
            id: `${account.id}:${child.id}:${childIndex}`,
          };
        }),
      };
    });
  }, [summary.accounts, t]);

  const selectedAccount = accounts.find((account) => account.id === selectedAccountId) ?? null;
  const topLevelChartData = useMemo(
    () =>
      accounts.map(({ children: _children, ...account }) => ({
        ...account,
      })),
    [accounts],
  );
  const chartData = selectedAccount?.children?.length
    ? selectedAccount.children
    : topLevelChartData;
  const currentDetail = activeNode ?? selectedAccount ?? accounts[0] ?? null;
  const unpricedCount = accounts.reduce((sum, account) => sum + (account.unpricedCount ?? 0), 0);

  const handleNodeClick = (node: TreemapNode) => {
    const heatmapNode = node as RenderNode;
    setActiveNode(heatmapNode);
    if (heatmapNode.kind === "account") setSelectedAccountId(heatmapNode.id);
  };

  const clearSelection = () => {
    setSelectedAccountId(null);
    setActiveNode(null);
  };

  const detailShareLabel =
    currentDetail?.kind === "account" ? t("heatmapPortfolioShare") : t("heatmapAccountShare");
  const detailShare =
    currentDetail?.kind === "account"
      ? (currentDetail.portfolioShare ?? 0)
      : (currentDetail?.accountShare ?? 0);
  const detailFill = currentDetail
    ? tileFill(currentDetail.color, true, currentDetail.tone)
    : "var(--muted-foreground)";
  const chartLabel = t("heatmapChartLabel", { count: accounts.length });
  const chartSummaryItems = chartData
    .slice(0, 3)
    .map((node) => `${node.name} ${formatPercent(nodeShare(node))}`)
    .join(", ");
  const chartSummary = selectedAccount
    ? t("heatmapChartSummaryAccount", {
        account: selectedAccount.name,
        items: chartSummaryItems,
      })
    : t("heatmapChartSummaryPortfolio", { items: chartSummaryItems });
  const heatmapStyle = {
    "--heatmap-tile-base": "color-mix(in oklch, var(--muted) 84%, var(--card))",
    "--heatmap-tile-label":
      "light-dark(color-mix(in oklch, var(--foreground) 78%, var(--card)), color-mix(in oklch, var(--foreground) 86%, var(--card)))",
    "--heatmap-tile-label-muted":
      "light-dark(color-mix(in oklch, var(--foreground) 62%, var(--card)), color-mix(in oklch, var(--foreground) 76%, var(--card)))",
  } as CSSProperties;

  const renderDetailCard = (className?: string) =>
    currentDetail ? (
      <div
        className={cn("rounded-xl border bg-muted/20 p-3", className)}
        style={{
          backgroundColor: tintFill(currentDetail.color, 9),
          borderColor: borderTint(currentDetail.color, 28),
        }}
      >
        <div className="flex items-start gap-2">
          <span
            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-[3px] ring-1 ring-foreground/10"
            style={{ backgroundColor: detailFill }}
          />
          <p className="min-w-0 flex-1 truncate text-sm font-medium">{currentDetail.name}</p>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
          <div>
            <p className="text-muted-foreground">{detailShareLabel}</p>
            <p className="tabular-nums font-medium">
              {privacyMode ? HIDDEN : formatPercent(detailShare)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-muted-foreground">{summary.baseCurrency}</p>
            <p className="tabular-nums font-medium">
              {privacyMode
                ? HIDDEN
                : formatCurrency(currentDetail.value, summary.baseCurrency, true)}
            </p>
          </div>
        </div>
        <div
          className="mt-3 h-1.5 overflow-hidden rounded-full ring-1 ring-border/40"
          style={{ backgroundColor: tintFill(currentDetail.color, 10) }}
        >
          {/* The fill width encodes the share, so suppress it in privacy mode to
              match the hidden percentage above (same pattern as accounts-list). */}
          {!privacyMode && (
            <div
              className={cn(
                "h-full rounded-full",
                shouldReduceMotion ? "transition-none" : "transition-[width] duration-300 ease-out",
              )}
              style={{
                width: `${Math.min(100, Math.max(0, detailShare))}%`,
                backgroundColor: detailFill,
              }}
            />
          )}
        </div>
      </div>
    ) : null;

  const renderMobileDetailStrip = (className?: string) =>
    currentDetail ? (
      <div
        className={cn(
          "grid min-h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border px-2.5 py-2 shadow-sm shadow-foreground/5",
          className,
        )}
        style={{
          backgroundColor: tintFill(currentDetail.color, 9),
          borderColor: borderTint(currentDetail.color, 28),
        }}
      >
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-[3px] ring-1 ring-foreground/10"
          style={{ backgroundColor: detailFill }}
        />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{currentDetail.name}</span>
          <span className="block text-xs text-muted-foreground tabular-nums">
            {privacyMode ? HIDDEN : formatPercent(detailShare)}
          </span>
        </span>
        <span className="max-w-24 truncate text-right text-xs font-medium tabular-nums">
          {privacyMode ? HIDDEN : formatCurrency(currentDetail.value, summary.baseCurrency, true)}
        </span>
      </div>
    ) : null;

  return (
    <Card ref={cardRef} size={isCompact ? "sm" : "default"} style={heatmapStyle}>
      <CardHeader className="pb-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <CardTitle>{t("heatmapTitle")}</CardTitle>
            <CardDescription className="text-foreground/70 dark:text-muted-foreground">
              {t("heatmapSubtitle")}
            </CardDescription>
          </div>
          <div className="flex w-full max-w-full shrink-0 flex-col gap-2 sm:w-auto sm:items-end">
            <div className="w-full rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5 text-xs text-muted-foreground sm:w-fit">
              <span className="font-medium">{t("heatmapTotalAssetsLabel")}</span>{" "}
              <span className="tabular-nums text-foreground">
                {privacyMode
                  ? HIDDEN
                  : formatCurrency(summary.totalAssets, summary.baseCurrency, true)}
              </span>
            </div>
            {unpricedCount > 0 && !privacyMode && (
              <div className="inline-flex w-full max-w-full items-start gap-1.5 rounded-lg border border-warning/25 bg-warning/10 px-2.5 py-1.5 text-xs text-warning sm:w-fit sm:max-w-[18rem]">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <span>{t("heatmapUnpricedNote", { count: unpricedCount })}</span>
              </div>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent
        className={cn(
          isCompact ? "space-y-3 pt-1" : "space-y-4 pt-1",
          fillHeight && "lg:flex lg:min-h-0 lg:flex-1 lg:flex-col",
        )}
      >
        {accounts.length === 0 ? (
          <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-dashed border-border/60 bg-muted/20 px-6 text-center text-sm text-muted-foreground">
            {t("heatmapEmpty")}
          </div>
        ) : (
          <>
            <div
              className={cn(
                "grid gap-3",
                stacked
                  ? "grid-cols-1 grid-rows-[minmax(0,1fr)_auto]"
                  : "sm:gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]",
                fillHeight && "lg:min-h-0 lg:flex-1",
              )}
            >
              <div className={cn("min-w-0", fillHeight && "lg:flex lg:min-h-0 lg:flex-col")}>
                <div
                  className={cn(
                    "mb-2 flex min-h-8 items-center gap-2 overflow-hidden",
                    stacked && !selectedAccount && "hidden",
                  )}
                >
                  {selectedAccount && (
                    <>
                      <button
                        type="button"
                        onClick={clearSelection}
                        aria-label={t("heatmapBackLabel", { account: selectedAccount.name })}
                        className="inline-flex min-h-11 max-w-full shrink-0 items-center gap-1.5 rounded-lg border border-border/70 bg-background px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:min-h-8 lg:px-2"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
                        <span className="truncate">{t("heatmapBackToAccounts")}</span>
                      </button>
                      <p className="min-w-0 truncate text-xs font-medium text-muted-foreground">
                        {t("heatmapHoldingsMode", { account: selectedAccount.name })}
                      </p>
                    </>
                  )}
                  {!selectedAccount && (
                    <p className="text-xs font-medium text-muted-foreground">
                      {t("heatmapAccountAllocation")}
                    </p>
                  )}
                </div>
                {renderMobileDetailStrip("mb-3 sm:hidden")}
                <div
                  ref={chartRef}
                  aria-hidden={privacyMode || undefined}
                  className={cn(
                    "relative min-h-[168px] overflow-hidden bg-[color-mix(in_oklch,var(--muted)_24%,var(--card))] ring-1 ring-border/60 sm:min-h-[240px] transition-[filter] duration-300",
                    fillHeight ? "lg:min-h-0 lg:flex-1" : "lg:min-h-0",
                    privacyMode && "blur-sm pointer-events-none select-none",
                  )}
                  role="img"
                  aria-label={chartLabel}
                  aria-describedby={chartSummaryId}
                >
                  <p id={chartSummaryId} className="sr-only">
                    {chartSummary}
                  </p>
                  {chartWidth > 0 ? (
                    <Treemap
                      width={chartWidth}
                      height={chartHeight}
                      data={chartData}
                      dataKey="value"
                      nameKey="name"
                      type="flat"
                      content={(props) => (
                        <HeatmapTile
                          {...props}
                          activeNodeId={activeNode?.id ?? null}
                          compactLabels={isPhone}
                        />
                      )}
                      isAnimationActive={!shouldReduceMotion}
                      isUpdateAnimationActive={!shouldReduceMotion}
                      animationDuration={shouldReduceMotion ? 0 : 220}
                      animationEasing="ease-out"
                      onMouseEnter={(node) => setActiveNode(node as RenderNode)}
                      onClick={handleNodeClick}
                    />
                  ) : null}
                </div>
              </div>

              <div
                className={cn("min-w-0 space-y-3", fillHeight && "lg:flex lg:min-h-0 lg:flex-col")}
              >
                {!stacked && renderDetailCard("hidden sm:block")}

                {selectedAccount?.children && selectedAccount.children.length > 0 ? (
                  <div
                    className={cn(
                      stacked
                        ? "grid max-h-32 grid-cols-2 gap-1.5 overflow-y-auto"
                        : "max-h-[15rem] space-y-1 overflow-y-auto rounded-xl border border-border/60 bg-muted/10 p-1 sm:max-h-[18rem] lg:max-h-[23rem]",
                      fillHeight && !stacked && "lg:min-h-0 lg:flex-1",
                    )}
                  >
                    {selectedAccount.children.map((child) => (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => setActiveNode(child)}
                        onFocus={() => setActiveNode(child)}
                        onMouseEnter={() => setActiveNode(child)}
                        aria-pressed={activeNode?.id === child.id}
                        className={cn(
                          "grid min-h-11 w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:min-h-10",
                          stacked && "min-w-0 gap-x-2 bg-muted/30 px-2 py-1.5",
                          activeNode?.id === child.id &&
                            "bg-[color:var(--heatmap-child-active-bg)] ring-1 ring-inset ring-[color:var(--heatmap-child-active-border)]",
                        )}
                        style={
                          {
                            "--heatmap-child-active-bg": tintFill(child.color, 10),
                            "--heatmap-child-active-border": borderTint(child.color, 28),
                          } as CSSProperties
                        }
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-[3px] ring-1 ring-foreground/10"
                          style={{ backgroundColor: tileFill(child.color, false, child.tone) }}
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium" title={child.name}>
                            {child.name}
                          </span>
                          <span
                            className={cn(
                              "mt-0.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-xs",
                              isPhone ? "justify-start" : "justify-between",
                            )}
                          >
                            <span className="shrink-0 text-muted-foreground tabular-nums">
                              {privacyMode ? HIDDEN : formatPercent(child.accountShare ?? 0)}
                            </span>
                            <span className="min-w-0 truncate font-medium tabular-nums">
                              {privacyMode
                                ? HIDDEN
                                : formatCurrency(child.value, summary.baseCurrency, !stacked)}
                            </span>
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="relative sm:contents">
                    <div
                      className={cn(
                        stacked
                          ? "grid max-h-32 grid-cols-2 gap-1.5 overflow-y-auto"
                          : "-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 pr-2 overscroll-x-contain scrollbar-none sm:mx-0 sm:grid sm:max-h-[18rem] sm:grid-cols-2 sm:gap-1.5 sm:overflow-x-visible sm:overflow-y-auto sm:px-0 lg:block lg:max-h-[23rem] lg:space-y-1.5",
                        fillHeight && !stacked && "lg:min-h-0 lg:flex-1",
                      )}
                      style={
                        isPhone
                          ? ({
                              WebkitMaskImage:
                                "linear-gradient(to right, black calc(100% - 2rem), transparent)",
                              maskImage:
                                "linear-gradient(to right, black calc(100% - 2rem), transparent)",
                            } as CSSProperties)
                          : undefined
                      }
                    >
                      {accounts.map((account) => (
                        <button
                          key={account.id}
                          type="button"
                          onClick={() => {
                            setSelectedAccountId(account.id);
                            setActiveNode(account);
                          }}
                          onFocus={() => setActiveNode(account)}
                          onMouseEnter={() => setActiveNode(account)}
                          aria-pressed={selectedAccountId === account.id}
                          className={cn(
                            "grid min-h-11 w-40 shrink-0 snap-start grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:w-full md:min-h-10",
                            stacked && "min-w-0 bg-muted/30 px-2 py-1.5",
                            activeNode?.id === account.id || selectedAccountId === account.id
                              ? "border-[color:var(--heatmap-active-border)] bg-[color:var(--heatmap-active-bg)]"
                              : "border-transparent hover:bg-muted/60",
                          )}
                          style={
                            {
                              "--heatmap-active-bg": tintFill(account.color, 12),
                              "--heatmap-active-border": borderTint(account.color, 34),
                            } as CSSProperties
                          }
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-[3px] ring-1 ring-foreground/10"
                            style={{
                              backgroundColor: tileFill(account.color, false, account.tone),
                            }}
                          />
                          <span
                            className={cn(
                              "grid min-w-0 gap-x-2 gap-y-0.5",
                              stacked
                                ? "grid-cols-[auto_minmax(0,1fr)]"
                                : "sm:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-1 xl:grid-cols-[minmax(0,1fr)_auto]",
                            )}
                          >
                            <span
                              className={cn(
                                "truncate text-sm font-medium",
                                stacked && "col-span-full",
                              )}
                              title={account.name}
                            >
                              {account.name}
                            </span>
                            <span
                              className={cn(
                                "truncate text-xs font-medium tabular-nums",
                                stacked
                                  ? "order-last text-right"
                                  : "sm:text-right lg:text-left xl:text-right",
                              )}
                            >
                              {privacyMode
                                ? HIDDEN
                                : formatCurrency(account.value, summary.baseCurrency, !stacked)}
                            </span>
                            <span
                              className={cn(
                                "text-xs text-muted-foreground tabular-nums",
                                !stacked && "col-span-full",
                              )}
                            >
                              {privacyMode ? HIDDEN : formatPercent(account.portfolioShare)}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
