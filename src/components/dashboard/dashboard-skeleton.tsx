import { AccountsRow } from "./accounts-row";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendChartSkeleton } from "@/components/dashboard/trend-chart-skeleton";

export function ChartCardSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <Skeleton className="h-5 w-32" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[250px]" />
      </CardContent>
    </Card>
  );
}

/** Shared by the route skeleton and the streaming fallback. */
export function NetWorthSkeleton() {
  return (
    <Card className="net-worth-summary gap-0 px-4 py-5 md:rounded-2xl md:px-6 md:py-4">
      <div className="grid grid-cols-[minmax(0,3fr)_minmax(6.5rem,2fr)] gap-3 md:gap-6">
        <div className="self-center">
          <div className="flex items-center gap-1.5">
            <Skeleton className="size-8 rounded-full" />
            <Skeleton className="h-4 w-20" />
          </div>
          <Skeleton className="mt-[9px] h-9 w-32 max-w-full lg:h-10" />
          <Skeleton className="mt-3.5 h-4 w-28 max-w-full md:mt-3 md:h-6 md:w-40" />
        </div>
        <div className="grid self-center gap-6 md:gap-4">
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-col items-end justify-center gap-1">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-5 w-20 max-w-full md:h-7" />
            </div>
          ))}
        </div>
      </div>
      <Skeleton className="mt-4 h-1 w-full rounded-full" />
      <div className="mt-2 flex justify-between">
        <Skeleton className="h-4 w-10" />
        <Skeleton className="h-4 w-10" />
      </div>
    </Card>
  );
}

/** Planning rail card — GoalsMilestoneCard / ProjectionEntryCard shape:
 *  header (icon + title + view-all) over a goal name, progress bar, and bounds. */
export function GoalsCardSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <Skeleton className="h-4 w-4 rounded-sm shrink-0" />
            <Skeleton className="h-5 w-24" />
          </div>
          <Skeleton className="h-4 w-14" />
        </div>
      </CardHeader>
      <CardContent className="pt-0 space-y-2">
        <Skeleton className="h-4 w-32 max-w-full" />
        <Skeleton className="h-2 w-full rounded-full" />
        <div className="flex items-center justify-between">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-16" />
        </div>
      </CardContent>
    </Card>
  );
}

/** Watchlist rail card — header + three quote rows (symbol/name + change pill). */
export function WatchlistCardSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <Skeleton className="h-4 w-4 rounded-sm shrink-0" />
            <Skeleton className="h-5 w-24" />
          </div>
          <Skeleton className="h-4 w-14" />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {[...Array(3)].map((_, i) => (
          <div
            key={i}
            className="flex items-center justify-between gap-3 border-t border-border/50 py-2.5 first:border-t-0 first:pt-0 last:pb-0"
          >
            <div className="min-w-0 space-y-1.5">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-3 w-28 max-w-full" />
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-3 w-12" />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

/** Match the dashboard treemap's legend placement while the chart loads. */
export function PortfolioHeatmapSkeleton() {
  return (
    <Card className="@container">
      <CardHeader className="pb-2">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </CardHeader>
      <CardContent className="grid gap-3 lg:min-h-0 lg:flex-1 lg:@min-[42rem]:grid-cols-[minmax(0,1fr)_18rem] xl:@min-[42rem]:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-[240px] sm:h-[280px] lg:h-auto" />
        <div className="hidden grid-cols-2 gap-2 lg:grid @min-[42rem]:grid-cols-1">
          <Skeleton className="hidden h-24 @min-[42rem]:block" />
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function ConcentrationCardSkeleton() {
  return (
    <Card data-testid="portfolio-concentration-skeleton" className="lg:py-5 lg:pb-6">
      <CardHeader className="pb-2 xl:px-5">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </CardHeader>
      <CardContent className="grid gap-4 lg:gap-6 xl:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:max-lg:grid-cols-2 lg:gap-y-5">
          {[...Array(5)].map((_, index) => (
            <div key={index} className="space-y-2">
              <div className="flex justify-between gap-3">
                <Skeleton className="h-3 w-32 max-w-[70%] lg:h-5" />
                <Skeleton className="h-3 w-10" />
              </div>
              <Skeleton className="h-1.5 w-full rounded-full lg:h-2" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function AccountsRowSkeleton() {
  return (
    <AccountsRow
      concentration={<ConcentrationCardSkeleton />}
      accounts={
        <div className="space-y-3 lg:rounded-xl lg:bg-card lg:p-5 lg:ring-1 lg:ring-foreground/10">
          <Skeleton className="h-5 w-40" />
          <div className="hidden grid-cols-4 gap-4 lg:grid">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-4" />
            ))}
          </div>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      }
    />
  );
}

export function ChangesCardSkeleton() {
  return (
    <Card className="gap-2 rounded-2xl">
      <CardHeader>
        <Skeleton className="h-5 w-32" />
      </CardHeader>
      <CardContent className="grid flex-1 grid-rows-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex min-h-8 items-center justify-between">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-3 w-28" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4 md:space-y-8">
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-10 w-36 rounded-lg md:h-9" />
        <Skeleton className="h-5 w-28" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <div className="grid min-w-0 grid-cols-1 lg:col-span-8">
          <NetWorthSkeleton />
        </div>
        <div className="min-w-0 lg:col-span-8 lg:col-start-1 lg:row-start-2">
          <TrendChartSkeleton />
        </div>
        <div className="hidden min-w-0 grid-cols-1 lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:grid">
          <ChangesCardSkeleton />
        </div>
        <div className="flex min-w-0 flex-col gap-3 sm:gap-6 lg:col-span-4">
          <GoalsCardSkeleton />
          <WatchlistCardSkeleton />
        </div>
      </div>

      <div
        data-testid="portfolio-overview-skeleton"
        className="grid grid-cols-1 gap-3 sm:gap-6 lg:grid-cols-12"
      >
        <div className="flex min-w-0 flex-col gap-3 sm:gap-6 lg:col-span-4 lg:col-start-9 lg:row-start-1">
          <ChartCardSkeleton />
          <ChartCardSkeleton />
        </div>
        <div className="flex min-w-0 flex-col lg:col-span-8 lg:col-start-1 lg:row-start-1 lg:min-h-0 lg:contain-size lg:[&>*]:min-h-0 lg:[&>*]:flex-1">
          <PortfolioHeatmapSkeleton />
        </div>
      </div>
      <AccountsRowSkeleton />
    </div>
  );
}
