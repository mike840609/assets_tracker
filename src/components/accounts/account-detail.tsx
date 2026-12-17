"use client";
import { useQuickAction } from "./use-quick-action";

import { useState, useMemo, startTransition, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Pencil, ChevronLeft, Plus, Trash2 } from "lucide-react";
import { springConfig } from "@/lib/motion";

import dynamic from "next/dynamic";
import { EditHoldingDialog } from "./edit-holding-dialog";

const HoldingForm = dynamic(() => import("./holding-form").then((m) => m.HoldingForm), {
  ssr: false,
  loading: () => null,
});

const TransactionHistory = dynamic(
  () => import("./transaction-history").then((m) => m.TransactionHistory),
  {
    ssr: false,
    loading: () => <div className="h-32 bg-muted animate-pulse rounded-lg" />,
  },
);
import { AccountStatCards } from "./account-stat-cards";
import { RecurringSection } from "./recurring-section";
import { HoldingGroupHeader, HoldingRow } from "./holding-row";
import type { HoldingWithPrice } from "./holding-row";
import { HoldingsTable, type HoldingSortField } from "./holdings-table";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import type { SerializedAccountWithHoldings, SerializedHolding } from "@/lib/types";
import { showUndoDeleteToast } from "@/lib/undo-delete";
import type { AccountPriceMap } from "@/lib/services/account-service";
import { groupHoldingsByUnderlying, type HoldingGroupItem } from "@/lib/options";

type SortOrder = "asc" | "desc";

type MobileHoldingRow =
  | { key: string; holding: HoldingWithPrice; nested: boolean }
  | {
      key: string;
      group: Extract<HoldingGroupItem<HoldingWithPrice>, { kind: "group" }>;
      expanded: boolean;
    };

export function AccountDetail({
  account,
  priceMap,
  ratesMap = {},
  isDemo = false,
}: {
  account: SerializedAccountWithHoldings;
  priceMap: AccountPriceMap;
  ratesMap?: Record<string, number>;
  isDemo?: boolean;
}) {
  const router = useRouter();
  const t = useTranslations();
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [showHoldingForm, setShowHoldingForm] = useState(false);

  useEffect(() => {
    const handler = () => setShowHoldingForm(true);
    window.addEventListener("new-item", handler);
    return () => window.removeEventListener("new-item", handler);
  }, []);
  const [editingHolding, setEditingHolding] = useState<SerializedHolding | null>(null);
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState(account.name);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [sortField, setSortField] = useState<HoldingSortField>("marketValue");
  const [sortDirection, setSortDirection] = useState<SortOrder>("desc");
  const [optimisticHiddenIds, setOptimisticHiddenIds] = useState<Set<string>>(new Set());
  const [showAllMobileHoldings, setShowAllMobileHoldings] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const pendingHoldingDeletes = useRef<Set<string>>(new Set());

  // Commit any in-flight holding deletes if the user refreshes/navigates before the toast expires.
  useEffect(() => {
    function flush() {
      for (const id of pendingHoldingDeletes.current) {
        fetch(`/api/accounts/${account.id}/holdings`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
          keepalive: true,
        });
      }
    }
    // pagehide too: mobile browsers kill backgrounded tabs without firing
    // beforeunload, which silently dropped the pending delete.
    window.addEventListener("beforeunload", flush);
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("beforeunload", flush);
      window.removeEventListener("pagehide", flush);
    };
  }, [account.id]);

  const handleSort = (field: HoldingSortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection(
        field === "name" || field === "symbol" || field === "assetType" || field === "currency"
          ? "asc"
          : "desc",
      );
    }
  };

  const shouldReduceMotion = useReducedMotion();

  const holdingsWithValue: HoldingWithPrice[] = useMemo(
    () =>
      account.holdings.map((h) => {
        const quote = priceMap[h.symbol];
        const price = quote?.price ?? null;
        const quoteCurrency = quote?.currency || h.currency || "USD";
        const rate =
          quoteCurrency === account.currency
            ? 1
            : (ratesMap[`${quoteCurrency}_${account.currency}`] ?? 1);
        const multiplier = h.assetType === "OPTION" ? (h.contractMultiplier ?? 100) : 1;
        const marketValue = price !== null ? price * h.quantity * multiplier * rate : null;
        return {
          ...h,
          currentPrice: price,
          currentPriceCurrency: price !== null ? quoteCurrency : null,
          marketValue,
        };
      }),
    [account.holdings, account.currency, priceMap, ratesMap],
  );

  const totalHoldingsValue = holdingsWithValue.reduce((sum, h) => sum + (h.marketValue ?? 0), 0);

  const sortedHoldings = useMemo(() => {
    return [...holdingsWithValue].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case "symbol":
          comparison = a.symbol.localeCompare(b.symbol);
          break;
        case "name":
          comparison = a.name.localeCompare(b.name);
          break;
        case "assetType":
          comparison = a.assetType.localeCompare(b.assetType);
          break;
        case "currency":
          comparison = (a.currency || "USD").localeCompare(b.currency || "USD");
          break;
        case "quantity":
          comparison = a.quantity - b.quantity;
          break;
        case "currentPrice":
          comparison = (a.currentPrice ?? 0) - (b.currentPrice ?? 0);
          break;
        case "marketValue":
        case "percentage":
          comparison = (a.marketValue ?? 0) - (b.marketValue ?? 0);
          break;
      }
      return sortDirection === "asc" ? comparison : -comparison;
    });
  }, [holdingsWithValue, sortField, sortDirection]);

  useQuickAction("buy", () => {
    if (account.type === "ASSET" && account.category !== "BANK") setShowHoldingForm(true);
  });
  const isBank = account.category === "BANK";
  const filteredSortedHoldings = sortedHoldings.filter((h) => !optimisticHiddenIds.has(h.id));
  const holdingItems = groupHoldingsByUnderlying(
    filteredSortedHoldings,
    sortField === "marketValue" || sortField === "percentage" ? sortDirection : null,
  );
  const visibleMobileItems = showAllMobileHoldings ? holdingItems : holdingItems.slice(0, 20);
  // Flat rows, each keyed by what it shows, so a stock leaving or joining a group
  // keeps its key (no duplicate-row exit flash) and members still animate out on delete.
  const mobileRows: MobileHoldingRow[] = visibleMobileItems.flatMap((item): MobileHoldingRow[] => {
    if (item.kind === "single")
      return [{ key: item.holding.id, holding: item.holding, nested: false }];
    const expanded = !collapsedGroups.has(item.underlying);
    return [
      { key: `group:${item.underlying}`, group: item, expanded },
      ...(expanded ? item.holdings.map((h) => ({ key: h.id, holding: h, nested: true })) : []),
    ];
  });

  function toggleGroup(underlying: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (!next.delete(underlying)) next.add(underlying);
      return next;
    });
  }

  async function saveBalance(newBalance: number, note?: string, occurrenceDate?: string) {
    try {
      const res = await fetch(`/api/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cashBalance: newBalance, note, occurrenceDate }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error?.message || t("accountDetail.updateFailed"));
      }

      setRefreshTrigger((prev) => prev + 1);
      toast.success(t("accountDetail.balanceUpdated"));
      startTransition(() => {
        router.refresh();
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("accountDetail.updateFailed"));
      throw error;
    }
  }

  // Seed from the current name, not the one at mount: a refresh may have
  // renamed the account since, and saving the old name would revert that.
  function startEditingName() {
    setTempName(account.name);
    setIsEditingName(true);
  }

  async function handleNameSave() {
    if (tempName.trim() === "" || tempName === account.name) {
      setIsEditingName(false);
      setTempName(account.name);
      return;
    }

    setSavingName(true);
    try {
      const res = await fetch(`/api/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: tempName }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error?.message || t("accountDetail.updateFailed"));
      }

      toast.success(t("accountDetail.accountUpdated"));
      setIsEditingName(false);
      startTransition(() => {
        router.refresh();
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("accountDetail.updateFailed"));
      setTempName(account.name);
      setIsEditingName(false);
    } finally {
      setSavingName(false);
    }
  }

  async function confirmDeleteAccount() {
    setShowDeleteConfirm(false);
    setDeleting(true);
    try {
      const res = await fetch(`/api/accounts/${account.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success(t("accountDetail.accountDeleted"));
      // replace, not push: Back must not return to a page whose account is gone.
      // refresh drops the client router cache that still holds its old render.
      startTransition(() => {
        router.replace("/accounts");
        router.refresh();
      });
    } catch {
      toast.error(t("accountDetail.deleteFailed"));
      setDeleting(false);
    }
  }

  function deleteHolding(holdingId: string) {
    setOptimisticHiddenIds((prev) => new Set(prev).add(holdingId));
    pendingHoldingDeletes.current.add(holdingId);
    showUndoDeleteToast({
      message: t("accountDetail.holdingRemoved"),
      undoLabel: t("common.undo"),
      onUndo: () => {
        pendingHoldingDeletes.current.delete(holdingId);
        setOptimisticHiddenIds((prev) => {
          const next = new Set(prev);
          next.delete(holdingId);
          return next;
        });
      },
      onCommit: async () => {
        pendingHoldingDeletes.current.delete(holdingId);
        try {
          await fetch(`/api/accounts/${account.id}/holdings`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: holdingId }),
          });
          // Keep holdingId in optimisticHiddenIds until router.refresh() delivers
          // fresh props — removing it early can cause a flash from stale data.
          setRefreshTrigger((prev) => prev + 1);
          startTransition(() => {
            router.refresh();
          });
        } catch {
          toast.error(t("accountDetail.holdingDeleteFailed"));
          setOptimisticHiddenIds((prev) => {
            const next = new Set(prev);
            next.delete(holdingId);
            return next;
          });
        }
      },
    });
  }

  return (
    <>
      {/* Mobile Back Nav */}
      <div className="flex items-center gap-1.5 mb-4 md:hidden">
        <Link
          href="/accounts"
          className="inline-flex items-center gap-0.5 text-sm font-medium text-primary hover:text-primary/80 active:text-primary/60 transition-colors -ml-1"
          transitionTypes={["nav-back"]}
        >
          <ChevronLeft className="h-5 w-5" />
          {t("accountDetail.breadcrumb")}
        </Link>
      </div>

      {/* Desktop Breadcrumb */}
      <div className="hidden md:flex items-center gap-2 text-sm text-muted-foreground mb-4">
        <Link href="/accounts" className="hover:text-foreground" transitionTypes={["nav-back"]}>
          {t("accountDetail.breadcrumb")}
        </Link>
        <span>/</span>
        <span>{account.name}</span>
      </div>

      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          {isEditingName ? (
            <div className="flex items-center gap-2 max-w-md">
              <Input
                value={tempName}
                onChange={(e) => setTempName(e.target.value)}
                onBlur={handleNameSave}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleNameSave();
                  if (e.key === "Escape") {
                    setIsEditingName(false);
                    setTempName(account.name);
                  }
                }}
                disabled={savingName}
                className="text-2xl font-bold h-10 px-2"
                autoFocus
              />
            </div>
          ) : (
            <h2
              className="group inline-flex items-center gap-1.5 text-2xl font-bold tracking-tight cursor-pointer hover:text-primary hover:bg-accent/50 rounded-md px-1.5 -mx-1.5 py-0.5 transition-colors"
              onClick={startEditingName}
              role="button"
              tabIndex={0}
              aria-label={t("accountDetail.editName")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  startEditingName();
                }
              }}
            >
              <span className="truncate">{account.name}</span>
              <Pencil
                aria-hidden
                className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 transition-opacity shrink-0"
              />
            </h2>
          )}
          <div className="flex items-center gap-2 mt-1.5">
            <Badge variant={account.type === "ASSET" ? "default" : "destructive"}>
              {t(`common.${account.type.toLowerCase()}`, { defaultValue: account.type })}
            </Badge>
            <span className="text-sm text-muted-foreground">
              {t(`categories.${account.category}`, { defaultValue: account.category })} ·{" "}
              {account.currency}
            </span>
          </div>
        </div>
        <div className="hidden md:block shrink-0 pt-1">
          <Button
            variant="outline"
            size="sm"
            className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
            onClick={() => setShowDeleteConfirm(true)}
            disabled={deleting}
          >
            <Trash2 className="h-3.5 w-3.5 mr-1.5" />
            {deleting ? t("accountDetail.deleting") : t("accountDetail.deleteAccount")}
          </Button>
        </div>
      </div>

      <AccountStatCards
        account={account}
        totalHoldingsValue={totalHoldingsValue}
        onSaveBalance={saveBalance}
        onCashTransactionRecorded={() => setRefreshTrigger((prev) => prev + 1)}
      />

      {!isBank && (
        <>
          {/* Use compact rows when the two sidebars leave too little room for a table. */}
          <div className="@min-[46rem]/account:hidden mt-8">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-medium text-sm">
                {t("accountDetail.holdingsCount")}
                {filteredSortedHoldings.length > 0 && (
                  <span className="ml-1.5 text-muted-foreground font-normal">
                    ({filteredSortedHoldings.length})
                  </span>
                )}
              </h3>
              <Button
                size="sm"
                variant="ghost"
                className="-mr-2 h-11 text-primary px-2"
                onClick={() => setShowHoldingForm(true)}
              >
                <Plus className="h-4 w-4 mr-1.5" />
                {t("accountDetail.addHolding")}
              </Button>
            </div>

            {holdingsWithValue.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center rounded-2xl border border-dashed border-border/60 bg-muted/10">
                <div className="bg-primary/10 p-3 rounded-full mb-3">
                  <Plus className="w-5 h-5 text-primary" />
                </div>
                <p className="text-sm text-muted-foreground mb-4 max-w-xs">
                  {t("accountDetail.noHoldings")}
                </p>
                <Button size="sm" className="min-h-11" onClick={() => setShowHoldingForm(true)}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  {t("accountDetail.addHolding")}
                </Button>
              </div>
            ) : (
              <>
                {holdingsWithValue.length > 1 && (
                  <div className="sticky top-14 z-10 bg-background/90 backdrop-blur-sm border-b border-border/40 mb-2 py-2 flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs text-muted-foreground shrink-0">
                      {t("accountDetail.sortLabel")}
                    </span>
                    {(
                      [
                        {
                          field: "marketValue" as HoldingSortField,
                          label: t("accountDetail.colValue"),
                        },
                        {
                          field: "symbol" as HoldingSortField,
                          label: t("accountDetail.colSymbol"),
                        },
                        {
                          field: "percentage" as HoldingSortField,
                          label: t("accountDetail.colPercentage"),
                        },
                        {
                          field: "quantity" as HoldingSortField,
                          label: t("accountDetail.colQty"),
                        },
                      ] as { field: HoldingSortField; label: string }[]
                    ).map(({ field, label }) => (
                      <button
                        key={field}
                        onClick={() => handleSort(field)}
                        className={`text-xs px-3 py-2 sm:px-2.5 sm:py-1 rounded-full border transition-colors ${
                          sortField === field
                            ? "border-primary/40 bg-primary/10 text-primary font-medium"
                            : "border-border/50 text-muted-foreground hover:text-foreground hover:border-border hover:bg-muted/40"
                        }`}
                      >
                        {label}
                        {sortField === field ? (sortDirection === "asc" ? " ↑" : " ↓") : ""}
                      </button>
                    ))}
                  </div>
                )}
                <div className="rounded-2xl overflow-hidden border border-border/40 bg-card">
                  <AnimatePresence initial={false}>
                    {mobileRows.map((row, index) => (
                      <motion.div
                        key={row.key}
                        layout={shouldReduceMotion ? false : "position"}
                        initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                        transition={shouldReduceMotion ? { duration: 0 } : springConfig}
                      >
                        {index > 0 && (
                          <div
                            className={`h-px ${"nested" in row && row.nested ? "bg-border/40 ml-9 mr-4" : "bg-border/60 mx-4"}`}
                          />
                        )}
                        {"group" in row ? (
                          <HoldingGroupHeader
                            underlying={row.group.underlying}
                            count={row.group.holdings.length}
                            marketValue={row.group.marketValue}
                            totalValue={totalHoldingsValue}
                            accountCurrency={account.currency}
                            expanded={row.expanded}
                            onToggle={() => toggleGroup(row.group.underlying)}
                          />
                        ) : (
                          <HoldingRow
                            holding={row.holding}
                            totalValue={totalHoldingsValue}
                            accountCurrency={account.currency}
                            onEdit={setEditingHolding}
                            onDelete={deleteHolding}
                            nested={row.nested}
                          />
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
                {!showAllMobileHoldings && holdingItems.length > 20 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAllMobileHoldings(true)}
                    className="w-full mt-2"
                  >
                    {t("accountDetail.showMore", { count: holdingItems.length - 20 })}
                  </Button>
                )}
              </>
            )}
          </div>

          {/* Desktop: data table */}
          <div className="hidden @min-[46rem]/account:block">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-medium text-sm">
                {t("accountDetail.holdingsCount")}
                {filteredSortedHoldings.length > 0 && (
                  <span className="ml-1.5 text-muted-foreground font-normal">
                    ({filteredSortedHoldings.length})
                  </span>
                )}
              </h3>
              <Button size="sm" onClick={() => setShowHoldingForm(true)}>
                {t("accountDetail.addHolding")}
              </Button>
            </div>
            {filteredSortedHoldings.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center rounded-xl border border-dashed border-border/60 bg-muted/10">
                <div className="bg-primary/10 p-3 rounded-full mb-3">
                  <Plus className="w-5 h-5 text-primary" />
                </div>
                <p className="text-sm text-muted-foreground mb-4 max-w-sm">
                  {t("accountDetail.noHoldings")}
                </p>
                <Button size="sm" onClick={() => setShowHoldingForm(true)}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  {t("accountDetail.addHolding")}
                </Button>
              </div>
            ) : (
              <HoldingsTable
                items={holdingItems}
                collapsedGroups={collapsedGroups}
                onToggleGroup={toggleGroup}
                totalValue={totalHoldingsValue}
                accountCurrency={account.currency}
                sortField={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
                onEdit={setEditingHolding}
                onDelete={deleteHolding}
              />
            )}
          </div>
        </>
      )}

      <div className="mt-8">
        <RecurringSection
          accountId={account.id}
          currency={account.currency}
          isBank={isBank}
          accountType={account.type}
          isDemo={isDemo}
          refreshTrigger={refreshTrigger}
          onChange={() => setRefreshTrigger((prev) => prev + 1)}
        />
      </div>

      <TransactionHistory
        accountId={account.id}
        isBank={isBank}
        accountType={account.type}
        refreshTrigger={refreshTrigger}
      />

      {/* Mobile Danger Zone */}
      <div className="mt-10 md:hidden pt-6 border-t border-border/40">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
          {t("accountDetail.dangerZone", { defaultValue: "Danger Zone" })}
        </p>
        <Button
          variant="outline"
          className="w-full text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
          onClick={() => setShowDeleteConfirm(true)}
          disabled={deleting}
        >
          <Trash2 className="h-4 w-4 mr-1.5" />
          {deleting ? t("accountDetail.deleting") : t("accountDetail.deleteAccount")}
        </Button>
      </div>

      <HoldingForm
        open={showHoldingForm}
        onClose={() => setShowHoldingForm(false)}
        accountId={account.id}
        onSuccess={() => setRefreshTrigger((prev) => prev + 1)}
      />

      {editingHolding && (
        <EditHoldingDialog
          open={!!editingHolding}
          onClose={() => setEditingHolding(null)}
          holding={editingHolding}
          accountId={account.id}
          onSuccess={() => setRefreshTrigger((prev) => prev + 1)}
        />
      )}

      <AlertDialog
        open={showDeleteConfirm}
        onOpenChange={(open) => {
          if (!open) setShowDeleteConfirm(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("accountDetail.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("accountDetail.deleteDescription", { name: account.name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDeleteAccount}>
              {t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
