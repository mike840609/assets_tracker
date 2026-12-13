"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Plus, Wallet, ArrowLeftRight, ChartCandlestick, Pencil, Landmark } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import type { SerializedAccount } from "@/lib/types";

export type QuickAccount = Pick<
  SerializedAccount,
  "id" | "name" | "category" | "currency" | "type"
>;
export function eligibleAccounts(accounts: QuickAccount[], action: "buy" | "balance" | "cash") {
  return action === "buy"
    ? accounts.filter((a) => a.type === "ASSET" && a.category !== "BANK")
    : accounts;
}

export const accountActions = [
  { action: "buy", Icon: ChartCandlestick },
  { action: "cash", Icon: ArrowLeftRight },
  { action: "balance", Icon: Pencil },
] as const;

export function QuickActions({
  accounts,
  sidebarCollapsed,
}: {
  accounts: QuickAccount[];
  sidebarCollapsed: boolean;
}) {
  const t = useTranslations("quickActions");
  const router = useRouter();
  const actionItems = accountActions.map(({ action, Icon }) => {
    const choices = eligibleAccounts(accounts, action);
    const go = (account: QuickAccount) =>
      router.push("/accounts/" + encodeURIComponent(account.id) + "?quick=" + action);
    const label = (
      <>
        <Icon aria-hidden className="size-4" />
        {t(action)}
      </>
    );
    if (!choices.length) return null;
    if (choices.length === 1)
      return (
        <DropdownMenuItem key={action} className="min-h-11" onClick={() => go(choices[0])}>
          {label}
        </DropdownMenuItem>
      );
    return (
      <DropdownMenuSub key={action}>
        <DropdownMenuSubTrigger className="min-h-11">{label}</DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="max-h-[55dvh] max-w-[65vw] overflow-y-auto">
          {choices.map((a) => (
            <DropdownMenuItem className="min-h-11" key={a.id} onClick={() => go(a)}>
              <span className="truncate">{a.name}</span>
              <span className="ml-auto text-xs text-muted-foreground">{a.currency}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    );
  });
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("title")}
        title={sidebarCollapsed ? t("title") : undefined}
        className={
          "flex w-full h-10 items-center rounded-lg bg-primary/10 text-primary hover:bg-primary/15 transition-colors text-sm font-medium " +
          (sidebarCollapsed ? "justify-center" : "gap-3 px-3")
        }
      >
        <Plus aria-hidden className="size-5 shrink-0" />
        {!sidebarCollapsed && t("title")}
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="start" className="min-w-44">
        {actionItems}
        {!!accounts.length && <DropdownMenuSeparator />}
        <DropdownMenuItem
          className="min-h-11"
          onClick={() => router.push("/accounts?quick=holding")}
        >
          <Wallet aria-hidden />
          {t("holding")}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-11"
          onClick={() => router.push("/accounts?quick=account")}
        >
          <Landmark aria-hidden />
          {t("account")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
