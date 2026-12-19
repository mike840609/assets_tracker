"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePrivacyMode } from "@/components/layout/privacy-mode-context";
import type { ConcentrationResult } from "@/lib/services/analysis-service";

export function ConcentrationCard({ top, topHoldingPct, hhi }: ConcentrationResult) {
  const t = useTranslations("concentration");
  const { privacyMode } = usePrivacyMode();
  const level = hhi >= 0.25 ? "high" : hhi >= 0.15 ? "moderate" : "low";

  return (
    <Card data-testid="portfolio-concentration-row" className="lg:py-5 lg:pb-6">
      <CardHeader className="pb-2 xl:px-5">
        <CardTitle className="text-base font-medium text-foreground">{t("title")}</CardTitle>
        <p className="text-xs text-muted-foreground">{t("subtitle")}</p>
      </CardHeader>
      <CardContent className="grid gap-4 lg:gap-6 xl:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-2xl font-semibold tabular-nums text-foreground xl:text-3xl">
              {privacyMode ? "***" : `${topHoldingPct.toFixed(1)}%`}
            </div>
            <div className="text-[11px] text-muted-foreground xl:text-xs">
              {t("largestPosition")}
            </div>
          </div>
          <span className="rounded-full bg-muted px-2 py-1 text-[11px] text-muted-foreground xl:text-xs">
            {t(`level_${level}` as "level_low" | "level_moderate" | "level_high")}
          </span>
        </div>
        <ul className="grid grid-cols-1 gap-x-6 gap-y-3 sm:max-lg:grid-cols-2 lg:gap-y-5">
          {top.map((position) => (
            <li key={position.label} className="min-w-0">
              <div className="mb-1 flex items-baseline justify-between gap-2 text-xs lg:mb-2 xl:text-sm">
                <span className="min-w-0 truncate text-foreground" title={position.label}>
                  {position.label}
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {privacyMode ? "***" : `${position.pct.toFixed(1)}%`}
                </span>
              </div>
              <progress
                aria-hidden="true"
                max={100}
                value={privacyMode ? 0 : position.pct}
                className="block h-1.5 w-full appearance-none overflow-hidden rounded-full border-0 bg-muted lg:h-2 [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary"
              />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
