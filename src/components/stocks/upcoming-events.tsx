"use client";

import { useContext, useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Card, CardTitle } from "@/components/ui/card";
import type { PortfolioEvent } from "@/lib/services/portfolio-events";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { cn } from "@/lib/utils";
import { FeedVersion } from "./event-feed-provider";
import { loadFeed, readFeed } from "./event-feed";
import styles from "./upcoming-events.module.css";

const DASHBOARD_PREVIEW_EVENTS = 4;
const PREVIEW_DAYS = 3;
const PREVIEW_PER_DAY = 3;

export function UpcomingEvents({ dashboard = false }: { dashboard?: boolean }) {
  const version = useContext(FeedVersion);
  return <Timeline key={version} version={version} dashboard={dashboard} />;
}

function Timeline({ version, dashboard }: { version: string; dashboard: boolean }) {
  const t = useTranslations("stocks.events");
  const locale = useLocale();
  const narrow = useIsMobile(1024);
  const desktopDashboard = dashboard && !narrow;
  const [events, setEvents] = useState<PortfolioEvent[] | undefined>(
    () => readFeed(version)?.events,
  );
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    loadFeed(version).then(
      (data) => {
        if (active) setEvents(data);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [version, attempt]);

  if (failed && !dashboard) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {t("unavailable")}{" "}
        <button
          type="button"
          className="min-h-11 underline underline-offset-4"
          onClick={() => {
            setFailed(false);
            setAttempt((value) => value + 1);
          }}
        >
          {t("retry")}
        </button>
      </p>
    );
  }
  // On a cold mobile visit reserve part of a preview, balancing the
  // displacement in either direction without delaying the stock rows.
  if (!events) return dashboard ? null : <div aria-hidden className="h-12 md:hidden" />;
  if (!events.length) return null;

  // The feed is already ordered by Taiwan day. Keep events on the same date together.
  const days = new Map<string, PortfolioEvent[]>();
  const preview =
    desktopDashboard && !expanded ? events.slice(0, DASHBOARD_PREVIEW_EVENTS) : events;
  for (const event of preview) {
    const day = days.get(event.date);
    if (day) day.push(event);
    else days.set(event.date, [event]);
  }

  const dates = Array.from(days);
  const single = desktopDashboard && events.length === 1;
  const canExpand = desktopDashboard
    ? events.length > DASHBOARD_PREVIEW_EVENTS
    : dates.length > PREVIEW_DAYS || dates.some(([, items]) => items.length > PREVIEW_PER_DAY);
  const visible = expanded || desktopDashboard ? dates : dates.slice(0, PREVIEW_DAYS);
  const dateFormat = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return (
    <Card size="sm" className={cn("px-4", single && "flex-row items-center gap-5")}>
      <div
        className={cn("flex items-center gap-3", single && "shrink-0 border-r border-border pr-5")}
      >
        <CardTitle>{t("title")}</CardTitle>
        <span className="text-xs text-muted-foreground">{t("period")}</span>
        {canExpand && (
          <button
            type="button"
            aria-expanded={expanded}
            className="group -my-2 ms-auto flex min-h-11 items-center gap-1 rounded text-xs text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:min-h-9"
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? t("collapse") : t("showAll", { count: events.length })}
            <ChevronDown aria-hidden className="size-3.5 group-aria-expanded:rotate-180" />
          </button>
        )}
      </div>
      <div className={cn(styles.timeline, single && "min-w-0 flex-1")}>
        <ol
          aria-label={t("title")}
          className={visible.length > 1 && visible.length <= 4 ? styles.across : undefined}
        >
          {visible.map(([date, items], index) => (
            <li
              key={date}
              className={cn(styles.day, single && "grid-cols-[auto_1rem_minmax(0,1fr)]!")}
            >
              <time
                dateTime={date}
                className={index === 0 ? "font-medium text-primary" : "text-muted-foreground"}
              >
                {dateFormat.format(new Date(date))}
              </time>
              <span aria-hidden className={styles.marker} />
              <ul className="space-y-1.5">
                {(expanded || desktopDashboard ? items : items.slice(0, PREVIEW_PER_DAY)).map(
                  (event) => (
                    <li
                      key={event.symbol + event.kind}
                      className={`${styles.event} flex flex-wrap items-baseline gap-x-2`}
                    >
                      <span className="break-all font-mono font-medium">{event.symbol}</span>
                      <span className="text-xs text-muted-foreground">
                        {event.kind === "dividend"
                          ? t("dividend")
                          : [
                              t("earnings"),
                              event.session === "UNKNOWN"
                                ? null
                                : t(event.session === "BMO" ? "beforeOpen" : "afterClose"),
                              event.isEstimate ? t("estimate") : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                      </span>
                    </li>
                  ),
                )}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </Card>
  );
}
