"use client";

import {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { ChartNoAxesCombined, ChevronDown, Coins, Target } from "lucide-react";
import { CardTitle } from "@/components/ui/card";
import { useTranslations } from "next-intl";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { CLIENT_STORAGE_KEYS, readClientStorage, writeClientStorage } from "@/lib/client-storage";

const choices = ["changes", "goals", "currency"] as const;
const icons = { changes: ChartNoAxesCombined, goals: Target, currency: Coins };
type Panel = (typeof choices)[number];
type Panels = Record<Panel, ReactNode>;
const storageKey = CLIENT_STORAGE_KEYS.dashboardSummary;

const SummaryContext = createContext<{
  panels: Panels;
  selected: Panel;
  select: (panel: Panel) => void;
  restoreFocus: (trigger: HTMLElement | null) => void;
} | null>(null);

export function DashboardSummary({ panels, children }: { panels: Panels; children: ReactNode }) {
  const pendingFocus = useRef(false);
  const singleColumn = useIsMobile(1024);
  const [preference, setPreference] = useState<Panel>("changes");

  useEffect(() => {
    const saved = readClientStorage(localStorage, storageKey, choices);
    if (saved) startTransition(() => setPreference(saved));
  }, []);

  function select(panel: Panel) {
    if (panel === preference) return;
    pendingFocus.current = true;
    setPreference(panel);
    writeClientStorage(localStorage, storageKey, panel);
  }

  // Selecting a different card unmounts the menu trigger. Restore keyboard
  // focus when the new title mounts, even if its card was still loading.
  function restoreFocus(trigger: HTMLElement | null) {
    if (!trigger || !pendingFocus.current) return;
    pendingFocus.current = false;
    trigger.focus({ preventScroll: true });
  }

  return (
    <SummaryContext
      value={{ panels, selected: singleColumn ? "changes" : preference, select, restoreFocus }}
    >
      {children}
    </SummaryContext>
  );
}

// Swap the selected panel with changes. Each appears exactly once and phones
// retain their original order even after a desktop preference was saved.
export function SummarySlot({ position }: { position: Panel }) {
  const context = useContext(SummaryContext);
  if (!context) return null;
  const { panels, selected } = context;
  if (position === "changes") return panels[selected];
  return panels[position === selected ? "changes" : position];
}

export function useSummaryHighlight(panel: Panel) {
  return useContext(SummaryContext)?.selected === panel;
}

export function SummaryTitle({ panel, children }: { panel: Panel; children?: ReactNode }) {
  const context = useContext(SummaryContext);
  const t = useTranslations("dashboard.summary");
  const Icon = icons[panel];

  if (context?.selected !== panel) {
    return (
      <CardTitle className="flex min-w-0 items-center gap-2">
        {panel !== "currency" && <Icon className="size-4 shrink-0 text-primary" aria-hidden />}
        <span className="truncate">{children ?? t(panel)}</span>
      </CardTitle>
    );
  }

  const { restoreFocus, selected, select } = context;
  return (
    <CardTitle className="min-w-0 @max-[14rem]/card-header:text-sm">
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={restoreFocus}
          title={t("choose")}
          className="group/title relative flex max-w-full cursor-pointer items-center gap-2 rounded-md text-left after:absolute after:-inset-y-1 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none data-popup-open:text-primary"
        >
          <Icon className="size-4 shrink-0 text-primary" aria-hidden />
          <span className="truncate">{t(panel)}</span>
          <ChevronDown
            aria-hidden
            className="-ml-1 size-4 shrink-0 text-muted-foreground group-hover/title:text-foreground group-data-popup-open/title:rotate-180 motion-safe:transition-transform"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" aria-label={t("choose")} className="w-max min-w-44">
          <DropdownMenuRadioGroup value={selected} onValueChange={select}>
            {choices.map((key) => {
              const OptionIcon = icons[key];
              return (
                <DropdownMenuRadioItem
                  closeOnClick
                  key={key}
                  value={key}
                  className="min-h-8 cursor-pointer gap-2 pl-2"
                >
                  <OptionIcon aria-hidden className="text-muted-foreground" />
                  {t(key)}
                </DropdownMenuRadioItem>
              );
            })}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </CardTitle>
  );
}
