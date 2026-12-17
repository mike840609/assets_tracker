import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function HeatmapSkeleton() {
  return (
    <div aria-hidden className="overflow-hidden pb-1">
      <Skeleton className="mb-2 h-4 w-48" />
      <Skeleton className="mb-1 ml-6 h-4 w-40" />
      {/* A repeated mask keeps the 7 × 44 grid and spacing with two shimmer layers. */}
      <div className="flex gap-2">
        <Skeleton className="heatmap-placeholder rounded-none h-[94px] w-4 shrink-0" />
        <Skeleton className="heatmap-placeholder rounded-none h-[94px] w-[612px]" />
      </div>
    </div>
  );
}

export function TrendChartSkeleton() {
  return (
    <Card className="pb-0">
      <CardHeader className="pb-2">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-5 w-24" />
        <Skeleton className="mt-1 h-[26px] w-64 sm:hidden" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[200px]" />
      </CardContent>
      <div className="border-t border-border/40 px-4 pt-3 pb-4">
        <HeatmapSkeleton />
        <Skeleton className="mt-3 h-[29px] w-32 md:hidden" />
      </div>
    </Card>
  );
}
