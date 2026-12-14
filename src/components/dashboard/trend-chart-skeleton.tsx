import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function TrendChartSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <Skeleton className="h-5 w-32" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[250px]" />
      </CardContent>
      {/* Heatmap footer skeleton */}
      <div className="border-t border-border/40 px-4 pt-3 pb-4">
        <Skeleton className="h-3 w-48 mb-2 ml-6" />
        {/* A repeated mask keeps the 7 × 44 grid and spacing with two shimmer layers. */}
        <div aria-hidden className="flex gap-2">
          <Skeleton className="heatmap-placeholder rounded-none h-[94px] w-4 shrink-0" />
          <Skeleton className="heatmap-placeholder rounded-none h-[94px] w-[612px]" />
        </div>
      </div>
    </Card>
  );
}
