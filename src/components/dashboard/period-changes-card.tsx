"use client";

import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePrivacyMode } from "@/components/layout/privacy-mode-context";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { SummaryTitle } from "./dashboard-summary";
import { FitCurrency } from "./net-worth-card";
import { DetailPopover, DetailRow } from "./detail-popover";
import type { PeriodChanges } from "./period-changes";

function percentage(value: number | null) {
  if (value === null) return "—";
  if (value === 0) return "0.00%";
  const magnitude = Math.abs(value);
  if (magnitude < 0.01) return value > 0 ? "<0.01%" : ">−0.01%";
  const digits =
    magnitude >= 10000
      ? new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(
          magnitude,
        )
      : magnitude.toFixed(2);
  return (value > 0 ? "+" : "−") + digits + "%";
}

export function PeriodChangesCard({
  rows,
  baseCurrency,
}: {
  rows: PeriodChanges;
  baseCurrency: string;
}) {
  const t = useTranslations("dashboard.summary");
  const { privacyMode } = usePrivacyMode();

  return (
    <Card className="@container min-w-0 gap-2 rounded-2xl">
      <CardHeader className="flex items-center justify-between">
        <SummaryTitle panel="changes" />
        <DetailPopover
          id="periods"
          title={t("comparison")}
          trigger={<Info className="size-4" aria-hidden />}
          className="-my-1 -mr-1 p-1 text-muted-foreground hover:text-foreground"
        >
          {rows.map(({ period, date }) => (
            <DetailRow key={period} label={t(period)}>
              {date ?? t("missing")}
            </DetailRow>
          ))}
          <div className="border-t pt-2 leading-relaxed text-muted-foreground">
            <dt className="sr-only">{t("changes")}</dt>
            <dd>{t("method")}</dd>
          </div>
        </DetailPopover>
      </CardHeader>
      <CardContent className="flex flex-1">
        <dl className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-4 gap-x-2 tabular-nums @xs:gap-x-4">
          {rows.map(({ period, amount, percent }) => {
            const hidden = privacyMode || amount === null;
            const color =
              hidden || amount === 0
                ? "text-muted-foreground"
                : amount > 0
                  ? "text-[var(--gain-ink)]"
                  : "text-[var(--loss-ink)]";
            const mask = privacyMode ? "***" : "—";
            return (
              <div
                key={period}
                className="col-span-full grid min-h-8 grid-cols-subgrid items-center border-b border-border/50 text-xs last:border-0 @xs:text-sm"
              >
                <dt className="text-muted-foreground">{t(period)}</dt>
                <dd className={`text-right font-medium ${color}`}>
                  {hidden ? (
                    mask
                  ) : (
                    <FitCurrency
                      className="relative"
                      amount={amount || 0}
                      prefix={amount > 0 ? "+" : ""}
                      maxDecimals={Math.abs(amount) < 1 ? 2 : 0}
                      currency={baseCurrency}
                      privacy={privacyMode}
                    />
                  )}
                </dd>
                <dd className={`text-right text-xs font-medium ${color}`}>
                  {hidden ? mask : percentage(percent)}
                </dd>
              </div>
            );
          })}
        </dl>
      </CardContent>
    </Card>
  );
}
