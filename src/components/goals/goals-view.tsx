"use client";

import {
  startTransition,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { Reorder, useDragControls } from "framer-motion";
import { toast } from "sonner";
import { useIsMobile, useIsViewportReady } from "@/hooks/use-is-mobile";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ArrowUpDown, CheckCircle2, GripVertical, Plus, Save, Target, X } from "lucide-react";
import type { GoalWithProgress, SerializedAccount } from "@/lib/types";
import type { ProjectionData } from "@/lib/services/projection-service";
import type { SerializedTrackedStock } from "@/lib/services/stock-watch-service";
import { GoalCard } from "./goal-card";
import { GoalFormDialog } from "./goal-form-dialog";
import { GoalsOnboarding } from "./goals-onboarding";
import {
  MOBILE_PLAN_TABS,
  addPendingClick,
  reconcilePendingTab,
  type PendingTab,
  getMobilePlanPanelId,
  getMobilePlanTabId,
  getMobilePlanTabFromUrl,
  handleMobilePlanTabKey,
  renderActiveMobilePlanPanel,
  shouldRenderMobilePlanContent,
  shouldRenderGoalsPanel,
  type MobilePlanTab,
} from "./mobile-plan-tabs";

const StockTrackerView = dynamic(
  () => import("@/components/stocks/stock-tracker-view").then((module) => module.StockTrackerView),
  { ssr: false },
);
const ProjectionView = dynamic(
  () => import("@/components/projections/projection-view").then((module) => module.ProjectionView),
  { ssr: false },
);

interface GoalsViewProps {
  desktopRequest: boolean;
  requestedTab?: MobilePlanTab;
  goalsWithProgress?: GoalWithProgress[];
  baseCurrency: string;
  accounts?: SerializedAccount[];
  projectionData?: ProjectionData;
  stocks?: SerializedTrackedStock[];
}

function ReorderGoalItem({ data }: { data: GoalWithProgress }) {
  const t = useTranslations("goals");
  const dragControls = useDragControls();
  const progress = Math.max(0, Math.min(100, Math.round(data.progressPercent)));

  return (
    <Reorder.Item
      value={data}
      dragListener={false}
      dragControls={dragControls}
      dragMomentum={false}
      layout="position"
      whileDrag={{ scale: 1.01 }}
      transition={{ type: "spring", stiffness: 520, damping: 38, mass: 0.85 }}
      style={{ willChange: "transform" }}
      className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5"
    >
      <button
        type="button"
        aria-label={t("dragHandleLabel")}
        className="inline-flex shrink-0 cursor-grab touch-none items-center justify-center rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        onPointerDown={(event) => dragControls.start(event)}
      >
        <GripVertical className="h-4 w-4" aria-hidden />
      </button>
      <Target className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <p className="min-w-0 flex-1 truncate text-sm font-medium">{data.goal.name}</p>
      {data.isCompleted ? (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--gain)]/15 px-2 py-0.5 text-xs font-semibold text-[var(--gain-ink)]">
          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden />
          {t("completed")}
        </span>
      ) : (
        <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-muted-foreground">
          {progress}%
        </span>
      )}
    </Reorder.Item>
  );
}

function ManageGoalsList({
  draft,
  onReorder,
}: {
  draft: GoalWithProgress[];
  onReorder: (next: GoalWithProgress[]) => void;
}) {
  const t = useTranslations("goals");

  return (
    <div className="space-y-3">
      <p className="text-xs leading-tight text-muted-foreground">{t("manageOrderHint")}</p>
      <Reorder.Group
        axis="y"
        values={draft}
        onReorder={onReorder}
        layoutScroll
        className="space-y-2"
      >
        {draft.map((data) => (
          <ReorderGoalItem key={data.goal.id} data={data} />
        ))}
      </Reorder.Group>
    </div>
  );
}

export function GoalsView({
  desktopRequest,
  requestedTab,
  goalsWithProgress,
  baseCurrency,
  accounts,
  projectionData,
  stocks,
}: GoalsViewProps) {
  const t = useTranslations("goals");
  const tNav = useTranslations("nav");
  const common = useTranslations("common");
  const router = useRouter();
  const searchParams = useSearchParams();
  // Mobile requests contain only the requested panel. Rotation must not
  // replace it with desktop Goals, whose data the server intentionally skipped.
  const narrow = useIsMobile();
  const isPlanHub = !desktopRequest || narrow;
  const isViewportReady = useIsViewportReady();
  const [createOpen, setCreateOpen] = useState(false);
  const [manageMode, setManageMode] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [draft, setDraft] = useState<GoalWithProgress[]>([]);
  const tabRefs = useRef<Partial<Record<MobilePlanTab, HTMLButtonElement | null>>>({});
  const [pending, setPending] = useState<PendingTab>(null);
  const loadedGoals = goalsWithProgress ?? [];
  const loadedAccounts = accounts ?? [];

  function enterManageMode() {
    setDraft([...loadedGoals]);
    setManageMode(true);
  }

  function cancelManageMode() {
    setManageMode(false);
    setDraft([]);
  }

  async function saveOrder() {
    setSavingOrder(true);
    try {
      const res = await fetch("/api/goals/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: draft.map((data) => data.goal.id) }),
      });
      if (!res.ok) throw new Error("reorder failed");
      toast.success(t("reorderSaved"));
      setManageMode(false);
      setDraft([]);
      startTransition(() => router.refresh());
    } catch {
      // Stay in manage mode so the user can retry without losing the arrangement.
      toast.error(t("reorderSaveFailed"));
    } finally {
      setSavingOrder(false);
    }
  }
  // Deep links for goals and projections open their matching sub-view.
  // The query is the canonical server selector; hashes remain supported for
  // existing links and are removed after the first client render.
  const hash = useSyncExternalStore(
    (onChange) => {
      window.addEventListener("hashchange", onChange);
      return () => window.removeEventListener("hashchange", onChange);
    },
    () => window.location.hash,
    () => "",
  );
  // The server only honors ?tab= for mobile user agents. A desktop UA below the
  // breakpoint (resized window, iPadOS Safari) still needs the URL's tab, so fall
  // back to reading it on the client.
  const desiredTab = getMobilePlanTabFromUrl(
    isPlanHub,
    requestedTab ?? searchParams.get("tab") ?? undefined,
    hash,
  );
  // A clicked tab shows before its navigation lands; reconcile it with the URL
  // each render (see reconcilePendingTab). Identity-stable, so this settles.
  const [pendingFor, setPendingFor] = useState(desiredTab);
  const reconciled = reconcilePendingTab(pending, pendingFor, desiredTab);
  if (pendingFor !== desiredTab) setPendingFor(desiredTab);
  if (reconciled !== pending) setPending(reconciled);
  const activeTab: MobilePlanTab = pending?.tab ?? desiredTab;
  // The server sends only the panel selected for this user agent.
  // Judge readiness by what actually arrived, not by which tab the server picked.
  const hasPanelData = (tab: MobilePlanTab) =>
    tab === "watchlist"
      ? stocks !== undefined
      : tab === "projections"
        ? projectionData !== undefined
        : goalsWithProgress !== undefined && accounts !== undefined;
  const hasLoadedActivePanel = hasPanelData(activeTab);
  const desiredLoaded = desktopRequest || hasPanelData(desiredTab);

  // Keep the structural tabpanels in the DOM so every tab retains its
  // aria-controls target, but only create the heavy mobile child for the active
  // mobile tab. The hydration-safe viewport hook keeps even the default Watchlist
  // child out of the desktop render.
  const mobileContentEnabled = shouldRenderMobilePlanContent(isViewportReady, isPlanHub);
  const activeMobilePanelContent =
    desktopRequest && mobileContentEnabled && activeTab !== "goals" ? (
      <NarrowDesktopPanel
        key={activeTab}
        tab={activeTab}
        baseCurrency={baseCurrency}
        refreshKey={goalsWithProgress}
      />
    ) : (
      renderActiveMobilePlanPanel(mobileContentEnabled, activeTab, {
        watchlist: () =>
          hasLoadedActivePanel && stocks ? (
            <StockTrackerView stocks={stocks} />
          ) : (
            <MobilePlanLoading />
          ),
        projections: () =>
          hasLoadedActivePanel && projectionData ? (
            <ProjectionView projectionData={projectionData} baseCurrency={baseCurrency} />
          ) : (
            <MobilePlanLoading />
          ),
      })
    );
  const renderGoalsContent = shouldRenderGoalsPanel(isViewportReady, isPlanHub, activeTab);

  useEffect(() => {
    if (!isPlanHub) return;

    tabRefs.current[activeTab]?.scrollIntoView({
      block: "nearest",
      inline: "center",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [activeTab, isPlanHub]);

  useEffect(() => {
    if (!isViewportReady || !isPlanHub) return;

    const params = new URLSearchParams(window.location.search);
    const canonicalTab = desiredTab === "watchlist" ? null : desiredTab;
    const needsTabUpdate = canonicalTab ? params.get("tab") !== canonicalTab : params.has("tab");
    if (desiredLoaded && !needsTabUpdate && !hash) return;

    if (canonicalTab) params.set("tab", canonicalTab);
    else params.delete("tab");
    const query = params.toString();
    const href = `${window.location.pathname}${query ? `?${query}` : ""}`;
    if (desiredLoaded) {
      window.history.replaceState(null, "", href);
      return;
    }

    router.replace(href);
  }, [desiredTab, desiredLoaded, hash, isPlanHub, isViewportReady, router]);

  const handleTabChange = (tab: MobilePlanTab) => {
    setPending((p) => addPendingClick(p, tab));
    const params = new URLSearchParams(window.location.search);
    if (tab === "watchlist") params.delete("tab");
    else params.set("tab", tab);
    const query = params.toString();
    const href = `${window.location.pathname}${query ? `?${query}` : ""}`;
    if (desktopRequest) window.history.replaceState(null, "", href);
    else router.replace(href);
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, tab: MobilePlanTab) => {
    const handled = handleMobilePlanTabKey({
      currentTab: tab,
      key: event.key,
      activate: handleTabChange,
      focus: (nextTab) => tabRefs.current[nextTab]?.focus(),
    });
    if (handled) event.preventDefault();
  };

  return (
    <div className="space-y-4">
      {/* Mobile-only tab switcher */}
      <div
        role="tablist"
        aria-orientation="horizontal"
        className={cn(
          "min-w-0 overflow-x-auto overscroll-x-contain border-b scrollbar-none",
          isPlanHub ? "flex" : "hidden",
        )}
      >
        {MOBILE_PLAN_TABS.map((tab) => (
          <button
            key={tab}
            ref={(node) => {
              tabRefs.current[tab] = node;
            }}
            id={getMobilePlanTabId(tab)}
            role="tab"
            type="button"
            onClick={() => handleTabChange(tab)}
            onKeyDown={(event) => handleTabKeyDown(event, tab)}
            aria-selected={activeTab === tab}
            aria-controls={getMobilePlanPanelId(tab)}
            tabIndex={activeTab === tab ? 0 : -1}
            className={cn(
              "-mb-px min-h-11 shrink-0 whitespace-nowrap border-b-2 px-3 text-sm font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              activeTab === tab
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tab === "watchlist" ? tNav("stocks") : tNav(tab)}
          </button>
        ))}
      </div>

      {/* Watchlist tab — mobile only */}
      <div
        id={getMobilePlanPanelId("watchlist")}
        role="tabpanel"
        aria-labelledby={getMobilePlanTabId("watchlist")}
        hidden={activeTab !== "watchlist"}
      >
        {activeTab === "watchlist" ? activeMobilePanelContent : null}
      </div>

      {/* Goals tab — always visible on desktop, conditional on mobile */}
      <div
        id={getMobilePlanPanelId("goals")}
        role="tabpanel"
        aria-labelledby={getMobilePlanTabId("goals")}
        hidden={activeTab !== "goals"}
      >
        {renderGoalsContent &&
        (!isPlanHub || hasLoadedActivePanel) &&
        goalsWithProgress &&
        accounts ? (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
              {manageMode ? (
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  <Button
                    variant="outline"
                    onClick={cancelManageMode}
                    disabled={savingOrder}
                    className="w-full sm:w-auto"
                  >
                    <X className="h-4 w-4" />
                    {common("cancel")}
                  </Button>
                  <Button onClick={saveOrder} disabled={savingOrder} className="w-full sm:w-auto">
                    <Save className="h-4 w-4" />
                    {savingOrder ? common("saving") : common("save")}
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                  {loadedGoals.length > 1 && (
                    <Button
                      variant="outline"
                      onClick={enterManageMode}
                      className="flex-1 sm:flex-none"
                    >
                      <ArrowUpDown className="h-4 w-4" />
                      {t("manageOrder")}
                    </Button>
                  )}
                  <Button
                    onClick={() => setCreateOpen(true)}
                    className="order-last w-full sm:order-none sm:w-auto sm:flex-none"
                  >
                    <Plus className="h-4 w-4" />
                    {t("addGoal")}
                  </Button>
                </div>
              )}
            </div>

            {loadedGoals.length === 0 ? (
              <GoalsOnboarding onAdd={() => setCreateOpen(true)} />
            ) : manageMode ? (
              <ManageGoalsList draft={draft} onReorder={setDraft} />
            ) : (
              <div className="grid gap-4">
                {loadedGoals.map((data) => (
                  <GoalCard
                    key={data.goal.id}
                    data={data}
                    baseCurrency={baseCurrency}
                    accounts={loadedAccounts}
                    defaultCurrency={baseCurrency}
                  />
                ))}
              </div>
            )}

            <GoalFormDialog
              open={createOpen}
              onOpenChange={setCreateOpen}
              accounts={loadedAccounts}
              defaultCurrency={baseCurrency}
            />
          </div>
        ) : renderGoalsContent ? (
          <MobilePlanLoading />
        ) : null}
      </div>

      {/* Projections tab — mobile only */}
      <div
        id={getMobilePlanPanelId("projections")}
        role="tabpanel"
        aria-labelledby={getMobilePlanTabId("projections")}
        hidden={activeTab !== "projections"}
      >
        {activeTab === "projections" ? activeMobilePanelContent : null}
      </div>
    </div>
  );
}

function MobilePlanLoading() {
  const common = useTranslations("common");
  return (
    <div
      role="status"
      aria-label={common("loading")}
      className="h-48 animate-pulse rounded-lg bg-muted"
    />
  );
}

// A narrow desktop (including iPadOS) enters Plan after hydration. Fetch only its
// visible panel. A router.refresh after stock edits supplies fresh server props.
function NarrowDesktopPanel({
  tab,
  baseCurrency,
  refreshKey,
}: {
  tab: "watchlist" | "projections";
  baseCurrency: string;
  refreshKey: GoalsViewProps["goalsWithProgress"];
}) {
  const [panel, setPanel] = useState<Pick<GoalsViewProps, "stocks" | "projectionData">>({});
  const [error, setError] = useState<Error>();
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(tab === "watchlist" ? "/api/stocks" : "/api/projections", {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Plan panel unavailable");
        const { data } = await response.json();
        if (!controller.signal.aborted)
          setPanel(tab === "watchlist" ? { stocks: data } : { projectionData: data });
      } catch (cause) {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause : new Error("Plan panel unavailable"));
      }
    }
    void load();
    return () => controller.abort();
  }, [tab, refreshKey, baseCurrency]);
  if (error) throw error;
  if (panel.stocks) return <StockTrackerView stocks={panel.stocks} />;
  if (panel.projectionData)
    return <ProjectionView projectionData={panel.projectionData} baseCurrency={baseCurrency} />;
  return <MobilePlanLoading />;
}
