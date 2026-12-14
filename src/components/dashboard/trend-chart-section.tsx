import type { ComponentProps, ReactNode } from "react";
import { LazyTrendChart } from "@/components/dashboard/lazy-charts";

export function TrendChartSection({
  baseCurrency,
  snapshots,
  footer,
}: {
  baseCurrency: string;
  snapshots: ComponentProps<typeof LazyTrendChart>["snapshots"];
  footer?: ReactNode;
}) {
  return <LazyTrendChart baseCurrency={baseCurrency} snapshots={snapshots} footer={footer} />;
}
