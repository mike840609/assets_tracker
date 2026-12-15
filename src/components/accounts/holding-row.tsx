"use client";

import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronRight, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { formatCurrency, formatPrice, formatQuantity } from "@/lib/currencies";
import { getOptionDisplay } from "@/lib/options";
import { useTranslations } from "next-intl";
import { usePrivacyMode } from "@/components/layout/privacy-mode-context";
import { useDensity } from "@/components/layout/density-context";
import { SwipeableRow } from "@/components/ui/swipeable-row";
import type { SerializedHolding } from "@/lib/types";

const HIDDEN = "***";

export interface HoldingWithPrice extends SerializedHolding {
  currentPrice: number | null;
  currentPriceCurrency: string | null;
  marketValue: number | null;
}

interface HoldingRowProps {
  holding: HoldingWithPrice;
  totalValue: number;
  accountCurrency: string;
  onEdit: (holding: HoldingWithPrice) => void;
  onDelete: (holdingId: string) => void;
  /** Indented as a member of an underlying group. */
  nested?: boolean;
}

export function HoldingRow({
  holding: h,
  totalValue,
  accountCurrency,
  onEdit,
  onDelete,
  nested = false,
}: HoldingRowProps) {
  const t = useTranslations();
  const { privacyMode } = usePrivacyMode();
  const { density } = useDensity();
  const isCompact = density === "compact";
  const optionDisplay = getOptionDisplay(h);
  const symbolLabel = optionDisplay ? optionDisplay.short : h.symbol;
  const nameLabel = optionDisplay ? optionDisplay.long : h.name;
  const isOption = h.assetType === "OPTION";

  return (
    <SwipeableRow
      actions={[
        {
          label: t("common.edit"),
          icon: Pencil,
          color: "bg-blue-500",
          onClick: () => onEdit(h),
        },
        {
          label: t("common.delete"),
          icon: Trash2,
          color: "bg-destructive",
          onClick: () => onDelete(h.id),
        },
      ]}
      onFullSwipe={() => onDelete(h.id)}
      className={`flex items-center gap-3 ${nested ? "pl-9 pr-4" : "px-4"} ${isCompact ? "py-2" : "py-3.5"} bg-card hover:bg-muted/40 active:bg-muted/60 transition-colors relative z-10`}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className="font-mono font-semibold text-sm"
            title={isOption ? optionDisplay?.occ : undefined}
          >
            {symbolLabel}
          </span>
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 rounded-sm">
            {h.assetType}
          </Badge>
          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 rounded-sm">
            {h.currency || "USD"}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground mt-0.5 truncate">{nameLabel}</p>
        <p className="text-xs text-muted-foreground/70 mt-0.5 tabular-nums">
          {privacyMode ? HIDDEN : formatQuantity(h.quantity, h.assetType)}
          {!privacyMode && isOption && <span className="ml-1">contracts</span>}
          {!privacyMode && h.currentPrice !== null && (
            <span className="ml-2">
              @ {formatPrice(h.currentPrice, h.currentPriceCurrency || h.currency || "USD")}
              {isOption && <span>/share</span>}
            </span>
          )}
        </p>
      </div>
      <div className="text-right shrink-0">
        <p className="text-sm font-medium tabular-nums">
          {privacyMode
            ? HIDDEN
            : h.marketValue !== null
              ? formatCurrency(h.marketValue, accountCurrency)
              : "—"}
        </p>
        <p className="text-xs text-muted-foreground tabular-nums mt-0.5">
          {privacyMode
            ? "—"
            : h.marketValue !== null && totalValue > 0
              ? `${((h.marketValue / totalValue) * 100).toFixed(1)}%`
              : "—"}
        </p>
      </div>
      {/* Keyboard / screen-reader path — swipe is the primary touch affordance */}
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t("common.holdingActionsFor", { name: symbolLabel })}
          className="inline-flex items-center justify-center rounded-md h-9 w-9 sm:h-7 sm:w-7 text-muted-foreground hover:bg-accent hover:text-accent-foreground shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => onEdit(h)}>{t("common.edit")}</DropdownMenuItem>
          <DropdownMenuItem className="text-destructive" onClick={() => onDelete(h.id)}>
            {t("common.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </SwipeableRow>
  );
}

interface HoldingGroupHeaderProps {
  underlying: string;
  count: number;
  marketValue: number | null;
  totalValue: number;
  accountCurrency: string;
  expanded: boolean;
  onToggle: () => void;
}

export function HoldingGroupHeader({
  underlying,
  count,
  marketValue,
  totalValue,
  accountCurrency,
  expanded,
  onToggle,
}: HoldingGroupHeaderProps) {
  const t = useTranslations();
  const { privacyMode } = usePrivacyMode();
  const isCompact = useDensity().density === "compact";

  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onToggle}
      className={`flex w-full min-h-11 items-center gap-3 px-4 ${isCompact ? "py-2" : "py-3"} bg-muted/20 text-left hover:bg-muted/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary`}
    >
      <ChevronRight
        className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${expanded ? "rotate-90" : ""}`}
        aria-hidden="true"
      />
      <span className="flex-1 min-w-0">
        <span className="font-mono font-semibold text-sm">{underlying}</span>
        <span className="ml-2 text-xs text-muted-foreground">
          {t("accountDetail.groupPositions", { count })}
        </span>
      </span>
      <span className="text-right shrink-0">
        <span className="block text-sm font-semibold tabular-nums">
          {privacyMode
            ? HIDDEN
            : marketValue !== null
              ? formatCurrency(marketValue, accountCurrency)
              : "—"}
        </span>
        <span className="block text-xs text-muted-foreground tabular-nums mt-0.5">
          {privacyMode || marketValue === null || totalValue <= 0
            ? "—"
            : `${((marketValue / totalValue) * 100).toFixed(1)}%`}
        </span>
      </span>
      {/* Keeps the value column aligned with member rows' action button */}
      <span className="w-9 sm:w-7 shrink-0" aria-hidden="true" />
    </button>
  );
}
