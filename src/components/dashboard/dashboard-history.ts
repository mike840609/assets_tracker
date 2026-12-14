import { taiwanCalendarDay } from "@/lib/app-day";
import type { NormalizedSnapshot } from "@/lib/services/history-service";

// Both charts share this array across the server/client boundary. Older dates
// still need amounts and annotations for the full-range trend tooltip, but only
// the current year's heatmap offers editing and needs snapshot IDs.
export function dashboardHistory(history: NormalizedSnapshot[], now: Date) {
  const year = String(taiwanCalendarDay(now).getUTCFullYear());
  return history.map(({ id, date, netWorth, totalAssets, totalLiabilities, label, note }) => ({
    date,
    netWorth,
    totalAssets,
    totalLiabilities,
    ...(date.startsWith(year) ? { id } : {}),
    ...(label ? { label } : {}),
    ...(note ? { note } : {}),
  }));
}
