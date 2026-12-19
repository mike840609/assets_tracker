"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { TrendingUp, ArrowRight } from "lucide-react";
import { SummaryTitle, useSummaryHighlight } from "./dashboard-summary";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

/**
 * Dashboard rail fallback shown when the user has no goals. Projections is a
 * sub-tab of /goals, so without this the planning rail is empty and the feature
 * has no home-screen scent for goal-less users. Keep the projection link
 * separate from the menu when this card is selected as the highlight.
 */
export function ProjectionEntryCard() {
  const t = useTranslations("goalsMilestone");
  const highlighted = useSummaryHighlight("goals");
  return (
    <Card
      className={
        highlighted
          ? "justify-center rounded-2xl"
          : "gap-0 py-0 transition-colors hover:bg-muted/30"
      }
    >
      {highlighted && (
        <CardHeader>
          <SummaryTitle panel="goals" />
        </CardHeader>
      )}
      <Link
        href="/goals#projections"
        className={`group block rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${highlighted ? "" : "py-4"}`}
      >
        <CardContent className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="text-sm font-medium text-foreground">{t("projectionTitle")}</span>
            </span>
            <ArrowRight
              className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none"
              aria-hidden="true"
            />
          </div>
          <p className="text-sm text-muted-foreground">{t("projectionHint")}</p>
        </CardContent>
      </Link>
    </Card>
  );
}
