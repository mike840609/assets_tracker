"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/currencies";
import { useTranslations } from "next-intl";
import { usePrivacyMode } from "@/components/layout/privacy-mode-context";
import { useDensity } from "@/components/layout/density-context";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { cn } from "@/lib/utils";
import { FitCurrency } from "./net-worth-card";
import { springConfig } from "@/lib/motion";
import type { NetWorthSummary } from "@/lib/types";

const HIDDEN = "***";

type SortField = "name" | "category" | "value" | "percentage";
type SortOrder = "asc" | "desc";

type Account = NetWorthSummary["accounts"][number];

function groupShare(account: Account, summary: NetWorthSummary) {
  const total = account.type === "ASSET" ? summary.totalAssets : summary.totalLiabilities;
  return total > 0 ? (account.totalValueInBaseCurrency / total) * 100 : 0;
}

export function AccountsSummary({ summary }: { summary: NetWorthSummary }) {
  const [sortField, setSortField] = useState<SortField>("value");
  const [sortDirection, setSortDirection] = useState<SortOrder>("desc");
  const t = useTranslations();
  const { privacyMode } = usePrivacyMode();
  const { density } = useDensity();
  const isCompact = density === "compact";
  const reduceMotion = useReducedMotion();
  const showList = useIsMobile(1024);

  // Allocation bars grow from 0 → their share once, the frame after mount, so
  // proportion reads as a quick fill (the existing transition-[width] carries it).
  // Skipped under reduced motion: bars render at full width immediately.
  const [barsGrown, setBarsGrown] = useState(false);
  useEffect(() => {
    if (!showList || reduceMotion) return;
    const id = requestAnimationFrame(() => setBarsGrown(true));
    return () => cancelAnimationFrame(id);
  }, [showList, reduceMotion]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection(field === "value" || field === "percentage" ? "desc" : "asc");
    }
  };

  const { assets, liabilities } = useMemo(() => {
    const doSort = (accounts: typeof summary.accounts) =>
      [...accounts].sort((a, b) => {
        let comparison = 0;
        if (sortField === "name") {
          comparison = a.name.localeCompare(b.name);
        } else if (sortField === "category") {
          const catA = t(`categories.${a.category}`, { defaultValue: a.category });
          const catB = t(`categories.${b.category}`, { defaultValue: b.category });
          comparison = catA.localeCompare(catB);
        } else if (sortField === "value") {
          comparison = a.totalValueInBaseCurrency - b.totalValueInBaseCurrency;
        } else if (sortField === "percentage") {
          comparison = groupShare(a, summary) - groupShare(b, summary);
        }
        return sortDirection === "asc" ? comparison : -comparison;
      });
    return {
      assets: doSort(summary.accounts.filter((a) => a.type === "ASSET")),
      liabilities: doSort(summary.accounts.filter((a) => a.type === "LIABILITY")),
    };
  }, [summary, sortField, sortDirection, t]);

  if (summary.accounts.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-muted-foreground text-center py-8">
            {t("accountsSummary.noAccounts")}{" "}
            <Link href="/accounts" className="text-primary underline">
              {t("accountsSummary.addFirstAccount")}
            </Link>
          </p>
        </CardContent>
      </Card>
    );
  }

  const labels = {
    name: t("accountsSummary.colAccount"),
    category: t("accountsSummary.colCategory"),
    value: t("accountsSummary.colValue", { currency: summary.baseCurrency }),
    percentage: showList ? t("accountsSummary.colPercentage") : t("accountsSummary.colShare"),
  };

  if (!showList) {
    const Direction = sortDirection === "asc" ? ArrowUp : ArrowDown;
    const columns = ["name", "category", "value", "percentage"] as const;

    return (
      <section>
        <Card
          className={cn("@container gap-2 px-4 xl:px-5", isCompact ? "py-3" : "pt-5 pb-3 xl:pb-4")}
        >
          <CardTitle>{t("accountsSummary.title")}</CardTitle>
          <table
            aria-label={t("accountsSummary.title")}
            className="w-full table-fixed text-left tabular-nums"
          >
            <thead>
              <tr>
                {columns.map((field) => {
                  const selected = sortField === field;
                  return (
                    <th
                      key={field}
                      scope="col"
                      aria-sort={
                        selected
                          ? sortDirection === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                      className={cn(
                        "font-medium",
                        field === "category" && "w-[21%]",
                        field === "value" && "w-[25%] @xl:w-[22%]",
                        field === "percentage" && "w-[24%] pr-6",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(field)}
                        className={cn(
                          "flex h-10 w-full cursor-pointer items-center gap-1 rounded-md text-xs whitespace-nowrap hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
                          selected ? "text-primary" : "text-muted-foreground",
                          (field === "value" || field === "percentage") && "justify-end",
                        )}
                      >
                        {labels[field]}
                        {selected && <Direction aria-hidden className="size-3.5 shrink-0" />}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            {assets.length > 0 && <AccountRows accounts={assets} summary={summary} />}
            {liabilities.length > 0 && <AccountRows accounts={liabilities} summary={summary} />}
          </table>
        </Card>
      </section>
    );
  }

  const sortOptions: SortField[] = ["value", "name", "percentage", "category"];

  const renderGroup = (accounts: typeof summary.accounts, isAsset: boolean) => {
    const totalDisplay = isAsset ? summary.totalAssets : summary.totalLiabilities;
    const label = isAsset ? t("common.asset").toUpperCase() : t("common.liability").toUpperCase();
    const accentClass = isAsset ? "text-[var(--gain-ink)]" : "text-[var(--loss-ink)]";
    const dotClass = isAsset ? "bg-[var(--gain)]" : "bg-[var(--loss)]";
    const totalAccentClass = isAsset ? "text-[var(--gain-ink)]" : "text-[var(--loss-ink)]";

    return (
      <div>
        <p
          className={`text-xs font-semibold uppercase tracking-widest mb-2 px-1 flex items-center gap-1.5 opacity-70 ${accentClass}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
          {label}
        </p>
        <div className="rounded-2xl overflow-hidden border border-border/40 bg-card">
          {accounts.map((account, index) => (
            <motion.div key={account.id} layout={!reduceMotion} transition={springConfig}>
              {index > 0 && <div className="h-px bg-border/60 mx-4" />}
              <div className="relative overflow-hidden">
                {!privacyMode && (
                  <div
                    className={`absolute inset-y-0 left-0 ${isAsset ? "bg-[var(--gain)]/5" : "bg-[var(--loss)]/5"} transition-[width] duration-500 ease-out`}
                    style={{
                      width: `${reduceMotion || barsGrown ? Math.max(0, Math.min(100, groupShare(account, summary))) : 0}%`,
                    }}
                  />
                )}
                <Link
                  href={`/accounts/${account.id}`}
                  prefetch={false}
                  className={`relative flex items-center gap-3 px-4 ${isCompact ? "py-1.5" : "py-3.5"} hover:bg-muted/40 active:bg-muted/60 transition-colors group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset`}
                  transitionTypes={["nav-forward"]}
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate group-hover:text-primary transition-colors">
                      {account.name}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {t(`categories.${account.category}`, { defaultValue: account.category })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <p className="text-sm font-medium tabular-nums">
                        {privacyMode
                          ? HIDDEN
                          : formatCurrency(account.totalValueInBaseCurrency, summary.baseCurrency)}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums mt-0.5">
                        {privacyMode ? "—" : `${groupShare(account, summary).toFixed(1)}%`}
                      </p>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0" />
                  </div>
                </Link>
              </div>
            </motion.div>
          ))}
          <div className="h-px bg-border/60" />
          <div className="flex items-center justify-between px-4 py-3 bg-muted/20">
            <span className="text-xs font-medium text-muted-foreground">
              {t("accountsSummary.total")}
            </span>
            <span className={`text-sm font-semibold tabular-nums ${totalAccentClass}`}>
              {privacyMode ? HIDDEN : formatCurrency(totalDisplay, summary.baseCurrency)}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-row flex-wrap items-center justify-between gap-2 px-1">
        <h2 className="font-heading text-base leading-snug font-medium">
          {t("accountsSummary.title")}
        </h2>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-0.5">
          {sortOptions.map((field) => (
            <button
              key={field}
              onClick={() => handleSort(field)}
              aria-pressed={sortField === field}
              className={`px-2 py-0.5 text-xs rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                sortField === field
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {labels[field]}
              {sortField === field ? (sortDirection === "asc" ? " ↑" : " ↓") : ""}
            </button>
          ))}
        </div>
      </div>
      <div className={isCompact ? "space-y-2" : "space-y-6"}>
        {assets.length > 0 && renderGroup(assets, true)}
        {liabilities.length > 0 && renderGroup(liabilities, false)}
      </div>
    </section>
  );
}

function AccountRows({ accounts, summary }: { accounts: Account[]; summary: NetWorthSummary }) {
  const t = useTranslations();
  const { privacyMode } = usePrivacyMode();
  const { density } = useDensity();
  const isAsset = accounts[0].type === "ASSET";
  const total = isAsset ? summary.totalAssets : summary.totalLiabilities;
  const money = (amount: number) => (
    <FitCurrency
      className="relative truncate"
      amount={amount}
      currency={summary.baseCurrency}
      privacy={privacyMode}
    />
  );

  return (
    <tbody>
      <tr
        className={cn(
          "border-y border-border/70",
          isAsset ? "text-[var(--gain-ink)]" : "text-[var(--loss-ink)]",
        )}
      >
        <th
          colSpan={2}
          scope="rowgroup"
          className={cn(
            "text-xs font-semibold tracking-widest uppercase",
            density === "compact" ? "h-8" : "h-10",
          )}
        >
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className={cn(
                "size-1.5 rounded-full",
                isAsset ? "bg-[var(--gain)]" : "bg-[var(--loss)]",
              )}
            />
            {t(isAsset ? "common.asset" : "common.liability")}
          </span>
        </th>
        <td className="text-right font-semibold">
          <span className="sr-only">{t("accountsSummary.total")}</span>
          {money(total)}
        </td>
        <td />
      </tr>
      {accounts.map((account) => {
        const share = groupShare(account, summary);
        const category = t(`categories.${account.category}`, { defaultValue: account.category });
        return (
          <tr
            key={account.id}
            className={cn(
              "group relative border-b border-border/50 last:border-b-0 hover:bg-muted/40 focus-within:bg-muted/40",
              density === "compact" ? "h-10" : "h-13",
            )}
          >
            <th scope="row" className="pr-2 font-medium">
              <Link
                href={`/accounts/${account.id}`}
                prefetch={false}
                transitionTypes={["nav-forward"]}
                title={
                  privacyMode
                    ? account.name
                    : [
                        account.name,
                        category,
                        formatCurrency(account.totalValueInBaseCurrency, summary.baseCurrency),
                      ].join(" · ")
                }
                className="block after:absolute after:inset-0 after:z-10 after:rounded-md group-hover:text-primary focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                <span className="block truncate">{account.name}</span>
              </Link>
            </th>
            <td className="truncate pr-1 text-xs text-muted-foreground @xl:text-sm">{category}</td>
            <td className="text-right font-medium">{money(account.totalValueInBaseCurrency)}</td>
            <td className="pl-2 @xl:pl-4">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground @xl:gap-3">
                {!privacyMode && (
                  <progress
                    aria-hidden="true"
                    max={100}
                    value={Math.max(0, Math.min(100, share))}
                    className={cn(
                      "h-1.5 min-w-0 flex-1 appearance-none overflow-hidden rounded-full border-0 bg-muted [&::-moz-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:rounded-full",
                      isAsset
                        ? "[&::-webkit-progress-value]:bg-[var(--gain)] [&::-moz-progress-bar]:bg-[var(--gain)]"
                        : "[&::-webkit-progress-value]:bg-[var(--loss)] [&::-moz-progress-bar]:bg-[var(--loss)]",
                    )}
                  />
                )}
                <span className="ml-auto min-w-11 text-right">
                  {privacyMode ? HIDDEN : `${share.toFixed(1)}%`}
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-3.5 shrink-0 opacity-60 group-hover:text-primary"
                />
              </div>
            </td>
          </tr>
        );
      })}
    </tbody>
  );
}
