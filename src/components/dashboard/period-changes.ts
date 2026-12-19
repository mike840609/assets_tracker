import { Decimal } from "@/generated/prisma/internal/prismaNamespace";
import { taiwanCalendarDay } from "@/lib/app-day";
import type { NormalizedSnapshot } from "@/lib/services/history-service";

// History is normalized to the current base currency and sorted oldest first.
// Use the last close before each calendar period, including on its first day.
export function periodChanges(
  history: Pick<NormalizedSnapshot, "date" | "netWorth">[],
  netWorth: number,
  now: Date,
) {
  const today = taiwanCalendarDay(now);
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth();
  const day = today.getUTCDate();
  const lastYearDay = Math.min(day, new Date(Date.UTC(year - 1, month + 1, 0)).getUTCDate());
  const close = (timestamp: number) => {
    const cutoff = new Date(timestamp).toISOString().slice(0, 10);
    return history.findLast((snapshot) => snapshot.date <= cutoff);
  };

  const yearStart = close(Date.UTC(year, 0, 0));
  const lastYear = close(Date.UTC(year - 1, month, lastYearDay));
  const ninetyDays = yearStart ? undefined : close(Date.UTC(year, month, day - 90));
  // A first snapshot from today or the future cannot establish a prior balance.
  const first = history[0]?.date < today.toISOString().slice(0, 10) ? history[0] : undefined;
  const periods = [
    ["week", close(Date.UTC(year, month, day - (today.getUTCDay() || 7)))],
    ["month", close(Date.UTC(year, month, 0))],
    [ninetyDays ? "past90Days" : "year", ninetyDays ?? yearStart],
    [!lastYear && first ? "sinceFirst" : "trailingYear", lastYear ?? first],
  ] as const;

  return periods.map(([period, baseline]) => {
    if (!baseline) return { period, date: null, amount: null, percent: null };

    const opening = new Decimal(baseline.netWorth);
    const delta = new Decimal(netWorth).minus(opening).toDecimalPlaces(2);
    return {
      period,
      date: baseline.date,
      amount: delta.toNumber(),
      percent: opening.isZero() ? null : delta.div(opening.abs()).times(100).toNumber(),
    };
  });
}

export type PeriodChanges = ReturnType<typeof periodChanges>;
