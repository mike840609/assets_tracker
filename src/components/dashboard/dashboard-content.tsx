import { UpcomingEvents } from "@/components/stocks/upcoming-events";
import { headers } from "next/headers";
import { isMobileUserAgent } from "@/lib/mobile-hub-route";
import { DeferredDashboardSection } from "./deferred-dashboard-section";
import { Suspense, cache } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { getMarketFreshness } from "@/lib/services/market-freshness";
import { prisma } from "@/lib/prisma";
import { LargeTitleHeading } from "@/components/layout/large-title-heading";
import { NetWorthCard } from "@/components/dashboard/net-worth-card";
import {
  LazyAllocationChart,
  LazyCurrencyExposureChart,
  LazyPortfolioHeatmap as PortfolioHeatmap,
} from "@/components/dashboard/lazy-charts";
import { TrendChartSkeleton } from "@/components/dashboard/trend-chart-skeleton";
import { computeConcentration } from "@/lib/services/analysis-service";
import { AccountsRow } from "./accounts-row";
import { AccountsSummary } from "@/components/dashboard/accounts-summary";
import { DashboardActions } from "@/components/dashboard/dashboard-actions";
import {
  getCachedNetWorthSummary,
  fetchUserAccountsWithHoldings,
  baselineIncludingNewAccounts,
} from "@/lib/services/net-worth-service";
import { getAllExchangeRates, resolveRate } from "@/lib/services/exchange-rate-service";
import { getOrCreateSettings } from "@/lib/services/settings-service";
import { getFullNormalizedHistory } from "@/lib/services/history-service";
import { HistoryHeatmap } from "@/components/history/history-heatmap";
import { ActiveDayBoundary } from "@/components/history/active-day-context";
import { computeGoalsWithProgress } from "@/lib/services/goal-service";
import { DashboardSummary, SummarySlot } from "./dashboard-summary";
import { PeriodChangesCard } from "./period-changes-card";
import { periodChanges } from "./period-changes";
import { dashboardHistory } from "./dashboard-history";
import { TrendChartSection } from "@/components/dashboard/trend-chart-section";
import { GoalsMilestoneCard } from "@/components/dashboard/goals-milestone-card";
import { ProjectionEntryCard } from "@/components/dashboard/projection-entry-card";
import { WatchlistCard } from "@/components/dashboard/watchlist-card";
import {
  ChartCardSkeleton,
  PortfolioHeatmapSkeleton,
  NetWorthSkeleton,
  GoalsCardSkeleton,
  ChangesCardSkeleton,
  AccountsRowSkeleton,
  WatchlistCardSkeleton,
} from "@/components/dashboard/dashboard-skeleton";
import { ConcentrationCard } from "./concentration-card";
import Link from "next/link";
import { ArrowRight, History } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardOnboarding } from "./dashboard-onboarding";
import { getCachedTrackedStocks } from "@/lib/services/stock-watch-service";
import { countActiveAccounts } from "@/lib/services/account-service";
import type { GoalWithProgress } from "@/lib/types";

/**
 * Cached previous-snapshot read — on the LCP critical path (NetWorthSection),
 * so it must not cost a live DB roundtrip per view. Snapshots are only written
 * by the cron and the data import, both of which revalidate `snapshots` /
 * `history:${userId}`. Returns a serialized shape (`"use cache"` can't carry
 * Prisma Decimal/Date).
 */
async function fetchPreviousSnapshotInner(userId: string) {
  "use cache";
  cacheTag("snapshots");
  cacheTag(`history:${userId}`);
  cacheLife("hours");
  const snapshot = await prisma.netWorthSnapshot.findFirst({
    where: { userId },
    orderBy: { date: "desc" },
    select: { date: true, netWorth: true, baseCurrency: true, createdAt: true, breakdown: true },
  });
  if (!snapshot) return null;
  const { breakdown } = snapshot;
  return {
    date: snapshot.date.toISOString(),
    netWorth: Number(snapshot.netWorth),
    baseCurrency: snapshot.baseCurrency,
    createdAt: snapshot.createdAt.toISOString(),
    // Keys only: which accounts the snapshot knew about.
    accountIds:
      breakdown && typeof breakdown === "object" && !Array.isArray(breakdown)
        ? Object.keys(breakdown)
        : null,
  };
}

const fetchPreviousSnapshot = cache(fetchPreviousSnapshotInner);

/* ---------- Streaming section components ---------- */

/**
 * Actions bar — fetches lightweight metadata (latest price + snapshots).
 * Streams independently from the heavier net-worth computation.
 */
async function DashboardActionsSection({
  userId,
  baseCurrency,
}: {
  userId: string;
  baseCurrency: string;
}) {
  const [previousSnapshot, freshness] = await Promise.all([
    fetchPreviousSnapshot(userId),
    getMarketFreshness(userId, baseCurrency),
  ]);

  return <DashboardActions {...freshness} lastSnapshotDate={previousSnapshot?.createdAt ?? null} />;
}

/**
 * Net worth card — the LCP element on the dashboard.
 * Fetches the cached summary and recent snapshots for the delta display.
 */
async function NetWorthSection({
  userId,
  baseCurrency,
  secondaryCurrency,
}: {
  userId: string;
  baseCurrency: string;
  secondaryCurrency?: string | null;
}) {
  const [summary, previousSnapshot] = await Promise.all([
    getCachedNetWorthSummary(userId, baseCurrency),
    fetchPreviousSnapshot(userId),
  ]);

  if (summary.accounts.length === 0) return null;

  const secondaryRate = secondaryCurrency
    ? resolveRate(await getAllExchangeRates(), baseCurrency, secondaryCurrency)
    : undefined;

  let previousNetWorth: number | undefined;
  let snapshotValue: number | undefined;
  if (previousSnapshot) {
    if (previousSnapshot.baseCurrency === baseCurrency) {
      previousNetWorth = previousSnapshot.netWorth;
    } else {
      const rateMap = await getAllExchangeRates();
      const rate = resolveRate(rateMap, previousSnapshot.baseCurrency, baseCurrency);
      if (rate !== undefined) previousNetWorth = previousSnapshot.netWorth * rate;
    }
    if (previousNetWorth !== undefined) {
      snapshotValue = previousNetWorth;
      previousNetWorth = baselineIncludingNewAccounts(
        previousNetWorth,
        previousSnapshot.accountIds,
        summary.accounts,
      );
    }
  }

  return (
    <NetWorthCard
      summary={summary}
      previousNetWorth={previousNetWorth}
      snapshotValue={snapshotValue}
      snapshotCreatedAt={previousSnapshot?.createdAt}
      previousSnapshotDate={previousNetWorth !== undefined ? previousSnapshot?.date : undefined}
      secondaryCurrency={secondaryCurrency}
      secondaryRate={secondaryRate}
    />
  );
}

/**
 * Allocation donut — asset composition by category.
 * Lives in the portfolio overview. Shares the cached summary (data-cache dedup).
 */
async function AllocationSection({
  userId,
  baseCurrency,
}: {
  userId: string;
  baseCurrency: string;
}) {
  const summary = await getCachedNetWorthSummary(userId, baseCurrency);
  if (summary.accounts.length === 0) return null;

  return <LazyAllocationChart summary={summary} />;
}

/**
 * Currency exposure donut — value split by currency.
 * Pairs with the portfolio heatmap row. Shares the cached summary (data-cache dedup).
 */
async function CurrencySection({ userId, baseCurrency }: { userId: string; baseCurrency: string }) {
  const summary = await getCachedNetWorthSummary(userId, baseCurrency);
  if (summary.accounts.length === 0) return null;

  return <LazyCurrencyExposureChart summary={summary} />;
}

/**
 * Goals milestone card — shows the next active goal ranked by deadline, then progress.
 * Streams independently, with a projection entry for users without goals.
 */
async function GoalsMilestoneSection({
  userId,
  baseCurrency,
}: {
  userId: string;
  baseCurrency: string;
}) {
  const goalsWithProgress = await computeGoalsWithProgress(userId, baseCurrency);
  // No goals: the planning rail would otherwise be empty and Projections (a
  // sub-tab of /goals) would have no dashboard scent. Surface a projection entry
  // instead so the feature stays discoverable for goal-less users.
  if (goalsWithProgress.length === 0) return <ProjectionEntryCard />;

  // Prefer soonest deadline; fall back to highest progress
  const active = goalsWithProgress.filter((g) => !g.isCompleted);
  const withDeadline = active
    .filter((g) => g.goal.targetDate)
    .sort(
      (a, b) => new Date(a.goal.targetDate!).getTime() - new Date(b.goal.targetDate!).getTime(),
    );
  const byProgress = active
    .filter((g) => !g.goal.targetDate)
    .sort((a, b) => b.progressPercent - a.progressPercent);
  const featured: GoalWithProgress | null =
    withDeadline[0] ?? byProgress[0] ?? goalsWithProgress[0] ?? null;

  return (
    <GoalsMilestoneCard
      featured={featured}
      totalGoals={goalsWithProgress.length}
      baseCurrency={baseCurrency}
    />
  );
}

/**
 * Trend chart + history heatmap — streams behind its Suspense boundary so the
 * dashboard shell never waits on snapshot history. Uses the same full-history
 * fetcher as the History tab: both render the same TrendChart behind one shared
 * range key. Project only after normalization so historical FX, annotations
 * and every range stay in sync with the History page.
 */
async function TrendSection({
  userId,
  baseCurrency,
  mobile,
}: {
  userId: string;
  baseCurrency: string;
  mobile: boolean;
}) {
  const [history, t] = await Promise.all([
    getFullNormalizedHistory(userId, baseCurrency),
    getTranslations("dashboard"),
  ]);

  const snapshots = dashboardHistory(history, new Date());
  return (
    <ActiveDayBoundary>
      <TrendChartSection
        baseCurrency={baseCurrency}
        snapshots={snapshots}
        footer={
          <>
            <DeferredDashboardSection mobile={mobile} stage="heatmap">
              <HistoryHeatmap snapshots={snapshots} baseCurrency={baseCurrency} showWeekControls />
            </DeferredDashboardSection>
            {/* Mobile-only entry point — the trend chart is the preview; this
              names the History destination inline. Desktop uses the sidebar route. */}
            <Link
              href="/history"
              className="md:hidden mt-3 flex items-center justify-between gap-2 rounded-sm border-t border-border/40 pt-3 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <span className="flex items-center gap-1.5">
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                {t("viewFullHistory")}
              </span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </>
        }
      />
    </ActiveDayBoundary>
  );
}

async function ChangesSection({ userId, baseCurrency }: { userId: string; baseCurrency: string }) {
  const [history, summary] = await Promise.all([
    getFullNormalizedHistory(userId, baseCurrency),
    getCachedNetWorthSummary(userId, baseCurrency),
  ]);
  return (
    <PeriodChangesCard
      rows={periodChanges(history, summary.netWorth, new Date())}
      baseCurrency={baseCurrency}
    />
  );
}

async function WatchlistSection({ userId }: { userId: string }) {
  const stocks = await getCachedTrackedStocks(userId);

  return <WatchlistCard stocks={stocks} />;
}

/** Both columns use the same balances. Cash-only accounts have no positions. */
async function AccountsSection({ userId, baseCurrency }: { userId: string; baseCurrency: string }) {
  const summary = await getCachedNetWorthSummary(userId, baseCurrency);
  if (summary.accounts.length === 0) return null;

  const concentration = computeConcentration(summary);
  return (
    <AccountsRow
      concentration={concentration.top.length > 0 ? <ConcentrationCard {...concentration} /> : null}
      accounts={<AccountsSummary summary={summary} />}
    />
  );
}

/**
 * Portfolio composition heatmap.
 * Sits between current exposure and account detail as a visual bridge.
 */
async function PortfolioHeatmapSection({
  userId,
  baseCurrency,
}: {
  userId: string;
  baseCurrency: string;
}) {
  const summary = await getCachedNetWorthSummary(userId, baseCurrency);
  const hasAssets = summary.accounts.some(
    (account) => account.type === "ASSET" && account.totalValueInBaseCurrency > 0,
  );
  if (!hasAssets) return null;

  return <PortfolioHeatmap summary={summary} fillHeight />;
}

/* ---------- Orchestrator ---------- */

export async function DashboardContent({ userId, title }: { userId: string; title: string }) {
  // Settings are data-cached (30s TTL) — resolves near-instantly on cache hit
  const settingsP = getOrCreateSettings(userId);

  // Pre-warm React caches for the inner sections
  void fetchUserAccountsWithHoldings(userId);
  void getAllExchangeRates();

  // First paint waits only on settings + the account count — everything else
  // (including the snapshot history, now inside TrendSection) streams behind
  // its own Suspense boundary.
  const [settings, accountCount, requestHeaders] = await Promise.all([
    settingsP,
    // Fast check: does this user have any active accounts?
    countActiveAccounts(userId),
    headers(),
  ]);
  const mobile = isMobileUserAgent(requestHeaders.get("user-agent"));
  const baseCurrency = settings.baseCurrency;

  const heading = <LargeTitleHeading>{title}</LargeTitleHeading>;
  if (accountCount === 0) {
    return (
      <>
        {heading}
        <DashboardOnboarding />
        <UpcomingEvents dashboard />
      </>
    );
  }

  return (
    <DashboardSummary
      panels={{
        changes: (
          <Suspense fallback={<ChangesCardSkeleton />}>
            <ChangesSection userId={userId} baseCurrency={baseCurrency} />
          </Suspense>
        ),
        goals: (
          <Suspense fallback={<GoalsCardSkeleton />}>
            <GoalsMilestoneSection userId={userId} baseCurrency={baseCurrency} />
          </Suspense>
        ),
        currency: (
          <Suspense fallback={<ChartCardSkeleton />}>
            <CurrencySection userId={userId} baseCurrency={baseCurrency} />
          </Suspense>
        ),
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {heading}
        <Suspense fallback={<Skeleton className="h-5 w-28" />}>
          <DashboardActionsSection userId={userId} baseCurrency={baseCurrency} />
        </Suspense>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <div className="grid min-w-0 grid-cols-1 lg:col-span-8">
          <Suspense fallback={<NetWorthSkeleton />}>
            <NetWorthSection
              userId={userId}
              baseCurrency={baseCurrency}
              secondaryCurrency={settings.secondaryCurrency}
            />
          </Suspense>
        </div>
        <div className="min-w-0 lg:col-span-8 lg:col-start-1 lg:row-start-2">
          <Suspense fallback={<TrendChartSkeleton />}>
            <DeferredDashboardSection mobile={mobile} stage="trend">
              <TrendSection userId={userId} baseCurrency={baseCurrency} mobile={mobile} />
            </DeferredDashboardSection>
          </Suspense>
        </div>
        <div
          data-testid="dashboard-highlight"
          className="hidden min-w-0 grid-cols-1 lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:grid"
        >
          <SummarySlot position="changes" />
        </div>
        <DeferredDashboardSection mobile={mobile} stage="planning">
          <div className="flex min-w-0 flex-col gap-3 sm:gap-6 lg:col-span-4">
            <SummarySlot position="goals" />
            <Suspense fallback={<WatchlistCardSkeleton />}>
              <WatchlistSection userId={userId} />
            </Suspense>
          </div>
        </DeferredDashboardSection>
      </div>

      <DeferredDashboardSection mobile={mobile} stage="portfolio">
        <UpcomingEvents dashboard />

        <div
          data-testid="portfolio-overview-row"
          className="grid grid-cols-1 gap-3 sm:gap-6 lg:grid-cols-12 animate-in fade-in slide-in-from-bottom-10 motion-slow fill-mode-both delay-100"
        >
          <div className="flex min-w-0 flex-col gap-3 sm:gap-6 lg:col-span-4 lg:col-start-9 lg:row-start-1">
            <Suspense fallback={<ChartCardSkeleton />}>
              <AllocationSection userId={userId} baseCurrency={baseCurrency} />
            </Suspense>
            <SummarySlot position="currency" />
          </div>
          <div className="flex min-w-0 flex-col lg:col-span-8 lg:col-start-1 lg:row-start-1 lg:min-h-0 lg:contain-size lg:[&>*]:min-h-0 lg:[&>*]:flex-1">
            <Suspense fallback={<PortfolioHeatmapSkeleton />}>
              <PortfolioHeatmapSection userId={userId} baseCurrency={baseCurrency} />
            </Suspense>
          </div>
        </div>
      </DeferredDashboardSection>
      <DeferredDashboardSection mobile={mobile} stage="accounts">
        <div className="animate-in fade-in slide-in-from-bottom-12 motion-slow fill-mode-both delay-150">
          <Suspense fallback={<AccountsRowSkeleton />}>
            <AccountsSection userId={userId} baseCurrency={baseCurrency} />
          </Suspense>
        </div>
      </DeferredDashboardSection>
    </DashboardSummary>
  );
}
