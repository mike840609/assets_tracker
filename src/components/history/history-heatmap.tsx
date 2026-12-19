"use client";

import { useCallback, useMemo, useState, useRef, useEffect, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useFormatter, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { taiwanCalendarDay } from "@/lib/app-day";
import { useActiveDayStore } from "@/components/history/active-day-context";
import { usePrivacyMode } from "@/components/layout/privacy-mode-context";
import { SnapshotLabelDialog } from "@/components/history/snapshot-label-dialog";
import { formatCurrency } from "@/lib/currencies";
import { hapticTick } from "@/lib/haptics";

const CELL_PX = 10;
const GAP_PX = 4;
const COL_WIDTH = CELL_PX + GAP_PX;
const CALENDAR_TIME_ZONE = "UTC";
const DAY_MS = 24 * 60 * 60 * 1000;

function calendarDate(year: number, monthIndex: number, day: number) {
  return new Date(Date.UTC(year, monthIndex, day));
}

function calendarDateFromString(dateString: string) {
  const [year, month, day] = dateString.split("-").map(Number);
  return calendarDate(year, month - 1, day);
}

function addUtcDays(date: Date, days: number) {
  return new Date(date.getTime() + days * DAY_MS);
}

function utcDateString(date: Date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Fixed reference dates for day-of-week label generation
const DOW_REF: (Date | null)[] = [
  calendarDate(2024, 0, 7), // Sun
  null,
  calendarDate(2024, 0, 9), // Tue
  null,
  calendarDate(2024, 0, 11), // Thu
  null,
  calendarDate(2024, 0, 13), // Sat
];

type SnapshotRow = {
  id?: string;
  date: string; // YYYY-MM-DD
  netWorth: number;
  label?: string | null;
  note?: string | null;
};

type GridDay = {
  id?: string;
  date: Date;
  dateString: string;
  hasSnapshot: boolean;
  netWorth?: number;
  label?: string | null;
  note?: string | null;
  change: number | null;
  isFuture: boolean;
  isOutsideYear: boolean;
};

type Props = {
  snapshots: SnapshotRow[];
  baseCurrency: string;
  showWeekControls?: boolean;
  labels?: {
    netWorth: string;
    change: string;
  };
};

export function HistoryHeatmap({
  snapshots,
  baseCurrency,
  labels,
  showWeekControls = false,
}: Props) {
  const format = useFormatter();
  const t = useTranslations("history");
  const { privacyMode } = usePrivacyMode();
  const [tooltip, setTooltip] = useState<{ day: GridDay; x: number; y: number } | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const tooltipLabels = labels ?? { netWorth: t("netWorth"), change: t("change") };
  const activePointerType = useRef<string | null>(null);
  const activeDayStore = useActiveDayStore();

  // Drive the trend chart's linked marker from whichever day is "active":
  // the desktop hover/focus target (tooltip) or the mobile tap selection.
  // store.set dedupes, so repeated tooltip position updates for the same day
  // are no-ops, and this component never subscribes to the value, so it does
  // not re-render when the marker moves.
  useEffect(() => {
    activeDayStore.set(tooltip?.day.dateString ?? selectedDate ?? null);
  }, [tooltip, selectedDate, activeDayStore]);

  const {
    gridDays,
    monthLabels,
    maxPos,
    maxNeg,
    weeksToShow,
    currentYear,
    todayColIndex,
    todayString,
  } = useMemo(() => {
    // "Today" is the Taiwan business day the snapshots are stamped with, not the
    // viewer's UTC day. The cron writes at 21:30 UTC, inside the window where the
    // Taiwan day is already UTC+1: on the UTC day that snapshot is `isFuture`, so
    // the newest day renders as an empty future cell — no tooltip, no shade —
    // until 08:00 Taipei. Between 00:00 and 05:30 Taipei the day is correctly
    // "today with no data yet", which is what the empty past cell means.
    const today = taiwanCalendarDay(new Date());
    const todayString = utcDateString(today);
    const currentYear = today.getUTCFullYear();

    // Both callers supply normalized, ascending history. Include the last
    // earlier reading for the first daily delta, even across a gap at New Year.
    const snapshotMap = new Map<string, SnapshotRow & { change: number | null }>();
    const yearStart = `${currentYear}-01-01`;
    for (let i = snapshots.length - 1; i >= 0; i--) {
      const snap = snapshots[i];
      if (snap.date < yearStart) break;
      const previous = snapshots[i - 1];
      const change = previous ? snap.netWorth - previous.netWorth : null;
      snapshotMap.set(snap.date, { ...snap, change });
    }

    // 3. Determine end date (Saturday on or after Dec 31st of current year)
    const dec31 = calendarDate(currentYear, 11, 31);
    const dayOfWeekEnd = dec31.getUTCDay(); // 0 = Sunday, 6 = Saturday
    const daysToAddToReachSaturday = 6 - dayOfWeekEnd;
    const endDate = addUtcDays(dec31, daysToAddToReachSaturday);

    // 4. Determine start date (Sunday on or before Jan 1st of current year)
    const jan1 = calendarDate(currentYear, 0, 1);
    const dayOfWeekStart = jan1.getUTCDay();
    const startDate = addUtcDays(jan1, -dayOfWeekStart);

    // 5. Calculate total days to show
    const daysToShow = Math.round((endDate.getTime() - startDate.getTime()) / DAY_MS) + 1;
    const weeksToShow = daysToShow / 7;

    const days: GridDay[] = [];
    const mLabels: { col: number; label: string }[] = [];
    let currentMonth = -1;
    let maxPositiveChange = 0;
    let maxNegativeChange = 0;

    for (let i = 0; i < daysToShow; i++) {
      const current = addUtcDays(startDate, i);

      const year = current.getUTCFullYear();
      const monthIndex = current.getUTCMonth();
      const dateString = utcDateString(current);

      const snapData = snapshotMap.get(dateString);
      const isFuture = current.getTime() > today.getTime();
      const isOutsideYear = year !== currentYear;
      const change = snapData?.change ?? null;

      // Track month boundaries for labels (only if we are still in the current year)
      if (year === currentYear && monthIndex !== currentMonth && current.getUTCDate() < 15) {
        currentMonth = monthIndex;
        mLabels.push({
          col: Math.floor(i / 7),
          label: format.dateTime(calendarDate(year, monthIndex, 1), {
            month: "short",
            timeZone: CALENDAR_TIME_ZONE,
          }),
        });
      }

      if (!isFuture && !isOutsideYear && change !== null) {
        if (change > maxPositiveChange) maxPositiveChange = change;
        if (change < maxNegativeChange) maxNegativeChange = change;
      }

      days.push({
        id: snapData?.id,
        date: current,
        dateString,
        hasSnapshot: !!snapData,
        netWorth: snapData?.netWorth,
        label: snapData?.label ?? null,
        note: snapData?.note ?? null,
        change,
        isFuture,
        isOutsideYear,
      });
    }

    // Column index of the current week, used to seed the initial scroll position
    const todayDayOffset = Math.round((today.getTime() - startDate.getTime()) / DAY_MS);
    const todayColIndex = Math.floor(todayDayOffset / 7);

    return {
      gridDays: days,
      monthLabels: mLabels,
      maxPos: maxPositiveChange,
      maxNeg: Math.abs(maxNegativeChange),
      weeksToShow,
      currentYear,
      todayColIndex,
      todayString,
    };
  }, [snapshots, format]);

  // Transpose the flat array into 7 rows (Sunday–Saturday)
  const rows = useMemo(() => {
    const result: (GridDay | undefined)[][] = [];
    for (let i = 0; i < 7; i++) {
      const row: (GridDay | undefined)[] = [];
      for (let j = 0; j < weeksToShow; j++) {
        row.push(gridDays[j * 7 + i]);
      }
      result.push(row);
    }
    return result;
  }, [gridDays, weeksToShow]);

  // One Tab stop for the calendar. Start at the newest reading and remember
  // the last focus while the user moves between the chart and the ledger.
  const [focusDate, setFocusDate] = useState<string | null>(null);
  const readings = useMemo(
    () => gridDays.filter((d) => d.hasSnapshot && !d.isFuture && !d.isOutsideYear),
    [gridDays],
  );
  const entryDate =
    readings.find((d) => d.dateString === focusDate)?.dateString ?? readings.at(-1)?.dateString;

  function navigateGrid(event: React.KeyboardEvent<HTMLDivElement>, index: number) {
    const { key, currentTarget } = event;
    if (key === "Enter" || key === " ") {
      event.preventDefault();
      currentTarget.click();
      return;
    }
    if (key === "Escape") {
      setTooltip(null);
      setSelectedDate(null);
      return;
    }
    let next: GridDay | undefined;
    if (key === "Home" || key === "End") {
      next = key === "Home" ? readings[0] : readings.at(-1);
    } else {
      const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[key];
      if (!step) return;
      // The grid is column-major. Skip gaps, preserving weekday for horizontal moves.
      for (let i = index + step; i >= 0 && i < gridDays.length; i += step) {
        const candidate = gridDays[i];
        if (candidate.hasSnapshot && !candidate.isFuture && !candidate.isOutsideYear) {
          next = candidate;
          break;
        }
      }
    }
    event.preventDefault();
    if (next)
      currentTarget
        .closest('[role="grid"]')
        ?.querySelector<HTMLElement>(`[data-date="${next.dateString}"]`)
        ?.focus();
  }

  const selectedDay = useMemo(
    () =>
      gridDays.find((day) => day.dateString === selectedDate && day.hasSnapshot && !day.isFuture),
    [gridDays, selectedDate],
  );

  const daysOfWeek = useMemo(
    () =>
      DOW_REF.map((d) =>
        d ? format.dateTime(d, { weekday: "narrow", timeZone: CALENDAR_TIME_ZONE }) : "",
      ),
    [format],
  );

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const dismissTooltip = useCallback(() => setTooltip(null), []);

  const [scrollEdges, setScrollEdges] = useState({
    left: false,
    right: false,
  });

  // Anchor recent weeks when the card changes width, including sidebar toggles.
  // Ordinary scrolling stays under the user's control.
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const measure = () => {
      const { scrollLeft, scrollWidth, clientWidth } = el;
      const left = scrollLeft > 4;
      const right = scrollLeft + clientWidth < scrollWidth - 4;
      setScrollEdges((prev) =>
        prev.left === left && prev.right === right ? prev : { left, right },
      );
    };
    const observer = new ResizeObserver(() => {
      const focused = el.querySelector('[role="gridcell"]:focus');
      if (focused) {
        focused.scrollIntoView({ block: "nearest", inline: "nearest" });
      } else {
        const offset = showWeekControls ? el.clientWidth * 0.75 - 24 : 8 * COL_WIDTH;
        el.scrollLeft = Math.max(0, todayColIndex * COL_WIDTH - offset);
      }
      measure();
    });
    observer.observe(el);
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, [todayColIndex, showWeekControls]);

  function scrollWeeks(direction: number) {
    const el = scrollContainerRef.current;
    if (!el) return;
    const weeks = Math.max(1, Math.floor((el.clientWidth / COL_WIDTH) * 0.8));
    el.scrollBy({ left: direction * weeks * COL_WIDTH });
  }

  const showTooltipAtElement = (day: GridDay, element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    setTooltip({ day, x: rect.left + rect.width / 2, y: rect.top });
  };

  // The tooltip is portaled and fixed to the viewport. On touch devices, a
  // focused cell can keep it alive after the page scrolls away, so any viewport
  // or heatmap movement should dismiss it instead of leaving a stale float.
  useEffect(() => {
    if (!tooltip) return;

    const heatmapScroller = scrollContainerRef.current;
    const pageScroller = document.querySelector("main");

    heatmapScroller?.addEventListener("scroll", dismissTooltip, { passive: true });
    pageScroller?.addEventListener("scroll", dismissTooltip, { passive: true });
    window.addEventListener("scroll", dismissTooltip, { passive: true });
    window.addEventListener("touchmove", dismissTooltip, { passive: true });
    window.addEventListener("wheel", dismissTooltip, { passive: true });
    window.addEventListener("resize", dismissTooltip);
    window.addEventListener("orientationchange", dismissTooltip);

    return () => {
      heatmapScroller?.removeEventListener("scroll", dismissTooltip);
      pageScroller?.removeEventListener("scroll", dismissTooltip);
      window.removeEventListener("scroll", dismissTooltip);
      window.removeEventListener("touchmove", dismissTooltip);
      window.removeEventListener("wheel", dismissTooltip);
      window.removeEventListener("resize", dismissTooltip);
      window.removeEventListener("orientationchange", dismissTooltip);
    };
  }, [dismissTooltip, tooltip]);

  // Persistent selection is a mobile-only alternative to the floating tooltip.
  // Clear it when the layout becomes desktop so it cannot reappear after a resize.
  useEffect(() => {
    const desktopLayout = window.matchMedia("(min-width: 768px)");
    const clearDesktopSelection = (event: MediaQueryListEvent) => {
      if (event.matches) setSelectedDate(null);
    };

    desktopLayout.addEventListener("change", clearDesktopSelection);
    return () => desktopLayout.removeEventListener("change", clearDesktopSelection);
  }, []);

  return (
    <div
      className={cn(
        "w-full transition-[filter] duration-300",
        privacyMode && "blur-sm pointer-events-none select-none",
      )}
      aria-hidden={privacyMode || undefined}
    >
      {/* Header: year label on the left, intensity legend on the right. Sits
          above the grid (not overlaid) so it never collides with the month
          labels, and gives the heatmap a visible title. */}
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <span>{t("activityYear", { year: currentYear })}</span>
          {showWeekControls && !privacyMode && (scrollEdges.left || scrollEdges.right) && (
            <div className="-my-2 hidden md:flex">
              {(["left", "right"] as const).map((side) => {
                const earlier = side === "left";
                const Icon = earlier ? ChevronLeft : ChevronRight;
                const label = t(earlier ? "earlierWeeks" : "laterWeeks");
                return (
                  <button
                    key={side}
                    type="button"
                    aria-label={label}
                    title={label}
                    disabled={!scrollEdges[side]}
                    onClick={() => scrollWeeks(earlier ? -1 : 1)}
                    className="grid size-8 cursor-pointer place-items-center rounded-md enabled:hover:bg-muted enabled:hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-35"
                  >
                    <Icon className="size-4" aria-hidden />
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div
          role="img"
          className="flex items-center gap-1.5 text-xs text-muted-foreground"
          aria-label={`${t("legendLoss")} – ${t("legendGain")}`}
        >
          <span aria-hidden="true">{t("legendLoss")}</span>
          <span className="size-[10px] rounded-[2px] bg-[var(--loss)]" aria-hidden="true" />
          <span className="size-[10px] rounded-[2px] bg-[var(--loss)]/50" aria-hidden="true" />
          <span
            className="size-[10px] rounded-[2px] bg-muted/40 dark:bg-muted/20"
            aria-hidden="true"
          />
          <span className="size-[10px] rounded-[2px] bg-[var(--gain)]/50" aria-hidden="true" />
          <span className="size-[10px] rounded-[2px] bg-[var(--gain)]" aria-hidden="true" />
          <span aria-hidden="true">{t("legendGain")}</span>
        </div>
      </div>

      {/*
        Scroll container clips the 52-week grid to the viewport width. The mask
        fades whichever edges still have hidden content: right-only when at the
        start, both when in the middle, left-only when at the end. This replaces
        the static right-only Tailwind mask so the fade correctly signals
        scrollability in both directions after the initial scroll-to-today.
      */}
      <div
        ref={scrollContainerRef}
        style={(() => {
          const { left, right } = scrollEdges;
          const mask =
            left && right
              ? "linear-gradient(to right, transparent 0%, black 8%, black 88%, transparent 100%)"
              : left
                ? "linear-gradient(to right, transparent 0%, black 8%, black 100%)"
                : right
                  ? "linear-gradient(to right, black 0%, black 88%, transparent 100%)"
                  : undefined;
          return mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined;
        })()}
        className="overflow-x-auto scrollbar-none pb-1"
      >
        <div className="inline-flex flex-col min-w-max">
          {/* Month Labels */}
          <div className="flex text-xs text-muted-foreground mb-1 ml-6 relative h-4">
            {monthLabels.map((m, i) => (
              <span key={i} className="absolute" style={{ left: `${m.col * COL_WIDTH}px` }}>
                {m.label}
              </span>
            ))}
          </div>

          <div className="flex gap-2">
            {/* Day Labels */}
            <div className="flex flex-col justify-between text-[10px] text-muted-foreground/75 leading-[10px] py-[2px]">
              {daysOfWeek.map((day, i) => (
                <span
                  key={i}
                  aria-hidden={day === "" ? true : undefined}
                  className="h-[10px] w-4 text-right"
                >
                  {day}
                </span>
              ))}
            </div>

            {/* Grid */}
            <div
              role="grid"
              aria-label={t("activityGridLabel", { year: currentYear })}
              aria-rowcount={7}
              aria-colcount={weeksToShow}
              className="flex flex-col gap-1"
            >
              {rows.map((row, rIdx) => (
                <div key={rIdx} role="row" aria-rowindex={rIdx + 1} className="flex gap-1">
                  {row.map((day, cIdx) => {
                    // Padding cells outside the current year — hide from AT
                    if (!day || day.isOutsideYear) {
                      return (
                        <div
                          key={cIdx}
                          role="gridcell"
                          aria-hidden="true"
                          className="w-[10px] h-[10px]"
                        />
                      );
                    }

                    const canShowDetails = day.hasSnapshot && !day.isFuture;
                    const isToday = day.dateString === todayString;
                    const isSelected = canShowDetails && day.dateString === selectedDate;

                    const dateLabel = format.dateTime(calendarDateFromString(day.dateString), {
                      dateStyle: "medium",
                      timeZone: CALENDAR_TIME_ZONE,
                    });
                    const parts = [dateLabel];
                    if (day.isFuture) parts.push(t("cellFuture"));
                    else if (!day.hasSnapshot) parts.push(t("cellEmpty"));
                    else {
                      parts.push(
                        t("cellWorth", {
                          value: privacyMode
                            ? t("cellHidden")
                            : formatCurrency(day.netWorth!, baseCurrency),
                        }),
                      );
                      if (day.change !== null)
                        parts.push(
                          t("cellChange", {
                            value: privacyMode
                              ? t("cellHidden")
                              : (day.change >= 0 ? "+" : "") +
                                formatCurrency(day.change, baseCurrency),
                          }),
                        );
                      if (!privacyMode && day.label) parts.push(t("cellTag", { value: day.label }));
                      if (!privacyMode && day.note) parts.push(t("cellNote", { value: day.note }));
                    }
                    const cellLabel = parts.join(", ");

                    // Future days sit fainter than past days with no snapshot, so the grid
                    // visibly bounds how far the tracking history actually reaches.
                    let bgClass = day.isFuture
                      ? "bg-muted/20 dark:bg-muted/10"
                      : "bg-muted/40 dark:bg-muted/20";
                    if (!day.isFuture && day.hasSnapshot) {
                      if (day.change === null || day.change === 0) {
                        bgClass = "bg-muted-foreground/30 dark:bg-muted-foreground/25";
                      } else if (day.change < 0) {
                        const intensity = maxNeg > 0 ? Math.abs(day.change) / maxNeg : 1;
                        if (intensity < 0.25) bgClass = "bg-[var(--loss)]/20";
                        else if (intensity < 0.5) bgClass = "bg-[var(--loss)]/40";
                        else if (intensity < 0.75) bgClass = "bg-[var(--loss)]/60";
                        else if (intensity < 0.95) bgClass = "bg-[var(--loss)]/80";
                        else bgClass = "bg-[var(--loss)]";
                      } else {
                        const intensity = maxPos > 0 ? day.change / maxPos : 1;
                        if (intensity < 0.25) bgClass = "bg-[var(--gain)]/20";
                        else if (intensity < 0.5) bgClass = "bg-[var(--gain)]/40";
                        else if (intensity < 0.75) bgClass = "bg-[var(--gain)]/60";
                        else if (intensity < 0.95) bgClass = "bg-[var(--gain)]/80";
                        else bgClass = "bg-[var(--gain)]";
                      }
                    }

                    return (
                      <div
                        key={cIdx}
                        role="gridcell"
                        aria-colindex={cIdx + 1}
                        aria-label={isToday ? t("cellToday", { label: cellLabel }) : cellLabel}
                        aria-selected={isSelected}
                        data-date={canShowDetails ? day.dateString : undefined}
                        tabIndex={canShowDetails && entryDate === day.dateString ? 0 : -1}
                        onKeyDown={
                          canShowDetails ? (e) => navigateGrid(e, cIdx * 7 + rIdx) : undefined
                        }
                        onPointerDown={
                          canShowDetails
                            ? (e) => {
                                activePointerType.current = e.pointerType;
                              }
                            : undefined
                        }
                        onPointerUp={
                          canShowDetails
                            ? () => {
                                activePointerType.current = null;
                              }
                            : undefined
                        }
                        onPointerCancel={
                          canShowDetails
                            ? () => {
                                activePointerType.current = null;
                              }
                            : undefined
                        }
                        onClick={
                          canShowDetails
                            ? () => {
                                // A click only becomes a persistent selection in the
                                // single-column mobile layout. Touch-generated clicks are
                                // naturally cancelled when the user scrolls the calendar.
                                if (window.matchMedia("(max-width: 767px)").matches) {
                                  hapticTick();
                                  setSelectedDate((current) =>
                                    current === day.dateString ? null : day.dateString,
                                  );
                                  setTooltip(null);
                                }
                              }
                            : undefined
                        }
                        onPointerEnter={
                          canShowDetails
                            ? (e) => {
                                // Anchor at the cell center (like keyboard focus) instead of
                                // tracking the cursor: a 10px cell makes per-pixel tooltip
                                // movement imperceptible, and dropping onPointerMove avoids
                                // re-rendering the whole grid on every mouse move.
                                if (e.pointerType === "mouse")
                                  showTooltipAtElement(day, e.currentTarget);
                              }
                            : undefined
                        }
                        onPointerLeave={
                          canShowDetails
                            ? (e) => {
                                if (e.pointerType === "mouse") setTooltip(null);
                              }
                            : undefined
                        }
                        onFocus={
                          canShowDetails
                            ? (e) => {
                                setFocusDate(day.dateString);
                                // Touch focus is followed by the persistent mobile detail
                                // panel. Keep the floating tooltip for keyboard navigation.
                                if (!activePointerType.current)
                                  showTooltipAtElement(day, e.currentTarget);
                              }
                            : undefined
                        }
                        onBlur={canShowDetails ? () => setTooltip(null) : undefined}
                        style={{ "--col": cIdx } as CSSProperties}
                        className={cn(
                          "w-[10px] h-[10px] rounded-[2px]",
                          // Only the year-to-date fills in; the blank future months stay put.
                          !day.isFuture && "history-cell-in",
                          canShowDetails &&
                            "relative after:absolute after:-inset-[2px] cursor-pointer transition-[transform,box-shadow] duration-150 ease-[var(--ease-out-expo)] hover:scale-125 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1 motion-reduce:transition-none",
                          bgClass,
                          isSelected &&
                            "relative z-10 scale-150 ring-2 ring-primary ring-offset-2 ring-offset-card",
                          // Neutral ink ring marks today: orientation, not a gain/loss signal.
                          isToday &&
                            !isSelected &&
                            "ring-1 ring-foreground/60 dark:ring-foreground/70",
                        )}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {selectedDay && (
        <div
          role="region"
          aria-label={t("selectedSnapshot")}
          className="mt-3 animate-in rounded-lg bg-muted/45 px-3 py-3 ring-1 ring-foreground/10 fade-in slide-in-from-top-1 duration-150 motion-reduce:animate-none md:hidden"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">
                {format.dateTime(calendarDateFromString(selectedDay.dateString), {
                  dateStyle: "medium",
                  timeZone: CALENDAR_TIME_ZONE,
                })}
              </p>
              {!privacyMode && selectedDay.label && (
                <p className="mt-0.5 truncate text-xs font-medium text-foreground/80">
                  {selectedDay.label}
                </p>
              )}
            </div>
            <button
              type="button"
              aria-label={t("clearSnapshotSelection")}
              className="-mr-1 -mt-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 active:bg-foreground/10"
              onClick={() => {
                hapticTick();
                setSelectedDate(null);
              }}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5 flex items-end justify-between gap-4 border-t border-border/50 pt-2.5">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{tooltipLabels.netWorth}</p>
              <p className="mt-0.5 truncate text-sm font-semibold tabular-nums text-foreground">
                {privacyMode ? "***" : formatCurrency(selectedDay.netWorth!, baseCurrency)}
              </p>
            </div>
            {selectedDay.change !== null && (
              <div className="shrink-0 text-right">
                <p className="text-xs text-muted-foreground">{tooltipLabels.change}</p>
                <p
                  className={cn(
                    "mt-0.5 text-sm font-semibold tabular-nums",
                    selectedDay.change > 0
                      ? "text-[var(--gain-ink)]"
                      : selectedDay.change < 0
                        ? "text-[var(--loss-ink)]"
                        : "text-muted-foreground",
                  )}
                >
                  {privacyMode
                    ? "***"
                    : (selectedDay.change >= 0 ? "+" : "") +
                      formatCurrency(selectedDay.change, baseCurrency)}
                </p>
              </div>
            )}
          </div>

          {!privacyMode && selectedDay.note && (
            <p className="mt-2.5 line-clamp-3 border-t border-border/50 pt-2.5 text-xs leading-relaxed text-muted-foreground">
              {selectedDay.note}
            </p>
          )}
          {!privacyMode && selectedDay.id && (
            <div className="mt-2.5 border-t border-border/50 pt-2">
              <SnapshotLabelDialog
                snapshot={{
                  id: selectedDay.id,
                  date: selectedDay.dateString,
                  label: selectedDay.label,
                  note: selectedDay.note,
                }}
                trigger="note"
                className="-ml-2"
              />
            </div>
          )}
          <span className="sr-only" aria-live="polite">
            {t("selectedSnapshot")}: {tooltipLabels.netWorth},{" "}
            {privacyMode ? "***" : formatCurrency(selectedDay.netWorth!, baseCurrency)}
            {selectedDay.change !== null && (
              <>
                ; {tooltipLabels.change},{" "}
                {privacyMode
                  ? "***"
                  : (selectedDay.change >= 0 ? "+" : "") +
                    formatCurrency(selectedDay.change, baseCurrency)}
              </>
            )}
          </span>
        </div>
      )}

      {typeof document !== "undefined" &&
        tooltip &&
        createPortal(
          <div
            role="tooltip"
            className="pointer-events-none fixed z-[60] min-w-[180px] -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-lg border border-border/60 bg-popover/95 px-3 py-2.5 shadow-xl ring-1 ring-black/5 backdrop-blur-md animate-in fade-in zoom-in-95 duration-100 dark:ring-white/5"
            style={{ left: tooltip.x, top: tooltip.y }}
          >
            <p className="border-b border-border/40 pb-1 text-xs font-semibold text-foreground/90">
              {format.dateTime(calendarDateFromString(tooltip.day.dateString), {
                dateStyle: "medium",
                timeZone: CALENDAR_TIME_ZONE,
              })}
            </p>
            <div className="mt-1.5 space-y-1 text-xs leading-relaxed">
              <div className="flex items-center justify-between gap-6">
                <span className="text-muted-foreground">{tooltipLabels.netWorth}</span>
                <span className="font-medium tabular-nums whitespace-nowrap text-foreground">
                  {privacyMode ? "***" : formatCurrency(tooltip.day.netWorth!, baseCurrency)}
                </span>
              </div>
              {tooltip.day.change !== null && (
                <div className="flex items-center justify-between gap-6">
                  <span className="text-muted-foreground">{tooltipLabels.change}</span>
                  <span
                    className={cn(
                      "font-medium tabular-nums whitespace-nowrap",
                      tooltip.day.change > 0
                        ? "text-[var(--gain-ink)]"
                        : tooltip.day.change < 0
                          ? "text-[var(--loss-ink)]"
                          : "text-muted-foreground",
                    )}
                  >
                    {privacyMode
                      ? "***"
                      : (tooltip.day.change >= 0 ? "+" : "") +
                        formatCurrency(tooltip.day.change, baseCurrency)}
                  </span>
                </div>
              )}
              {!privacyMode && (tooltip.day.label || tooltip.day.note) && (
                <div className="mt-1.5 space-y-1 border-t border-border/40 pt-1.5">
                  {tooltip.day.label && (
                    <div className="flex items-start justify-between gap-4">
                      <span className="shrink-0 text-muted-foreground">
                        {t("snapshotLabel.label")}
                      </span>
                      <span className="min-w-0 max-w-[13rem] text-right font-medium text-foreground">
                        {tooltip.day.label}
                      </span>
                    </div>
                  )}
                  {tooltip.day.note && (
                    <div className="space-y-0.5">
                      <span className="text-muted-foreground">{t("snapshotLabel.note")}</span>
                      <p className="max-w-[16rem] whitespace-pre-wrap text-foreground">
                        {tooltip.day.note}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-full h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border-b border-r border-border/60 bg-popover/95"
            />
          </div>,
          document.body,
        )}
    </div>
  );
}
