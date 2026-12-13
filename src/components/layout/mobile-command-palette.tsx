"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronLeft, Landmark, Wallet } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { accountActions, eligibleAccounts } from "@/components/dashboard/quick-actions";
import type { SearchAccount } from "@/components/dashboard/quick-accounts";

type Action = (typeof accountActions)[number]["action"];

export default function MobileCommandPalette({
  accounts,
  onClose,
}: {
  accounts: Promise<SearchAccount[]>;
  onClose: () => void;
}) {
  const items = use(accounts);
  const t = useTranslations();
  const router = useRouter();
  const [action, setAction] = useState<Action | null>(null);
  const [query, setQuery] = useState("");
  const navigate = (href: string) => {
    onClose();
    router.push(href);
  };
  const accountPath = (id: string) => "/accounts/" + encodeURIComponent(id);
  const selectAction = (next: Action | null) => {
    setAction(next);
    setQuery("");
  };
  const choices = action ? eligibleAccounts(items, action) : items;
  const placeholder = action ? t("quickActions.choose") : t("quickActions.search");
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        initialFocus={false}
        className="top-[calc(env(safe-area-inset-top)+1rem)] translate-y-0 gap-0 overflow-hidden p-0"
      >
        <DialogTitle className="sr-only">{placeholder}</DialogTitle>
        <Command key={action ?? "home"} label={placeholder}>
          <div className="flex items-center pr-10 [&>[data-slot=command-input-wrapper]]:flex-1">
            {action && (
              <button
                type="button"
                aria-label={t("common.back")}
                onClick={() => selectAction(null)}
                className="grid size-11 place-items-center"
              >
                <ChevronLeft className="size-5" />
              </button>
            )}
            <CommandInput
              className="text-base"
              value={query}
              onValueChange={setQuery}
              placeholder={placeholder}
            />
          </div>
          <CommandList className="max-h-[min(65dvh,28rem)] overscroll-contain [&_[cmdk-item]]:min-h-11">
            <CommandEmpty>{t("commandPalette.noResults")}</CommandEmpty>
            {!action && (
              <CommandGroup heading={t("quickActions.actions")}>
                {accountActions.map(({ action: next, Icon }) => {
                  const eligible = eligibleAccounts(items, next);
                  if (!eligible.length) return null;
                  return (
                    <CommandItem
                      key={next}
                      onSelect={() =>
                        eligible.length === 1
                          ? navigate(accountPath(eligible[0].id) + "?quick=" + next)
                          : selectAction(next)
                      }
                    >
                      <Icon />
                      {t("quickActions." + next)}
                    </CommandItem>
                  );
                })}
                <CommandItem onSelect={() => navigate("/accounts?quick=holding")}>
                  <Wallet />
                  {t("quickActions.holding")}
                </CommandItem>
                <CommandItem onSelect={() => navigate("/accounts?quick=account")}>
                  <Landmark />
                  {t("quickActions.account")}
                </CommandItem>
              </CommandGroup>
            )}
            <CommandGroup heading={action ? t("quickActions." + action) : t("nav.accounts")}>
              {choices.map((a) => (
                <CommandItem
                  key={a.id}
                  value={a.id}
                  keywords={[a.name, a.currency]}
                  onSelect={() => navigate(accountPath(a.id) + (action ? "?quick=" + action : ""))}
                >
                  <Wallet />
                  <span className="min-w-0 flex-1 truncate">{a.name}</span>
                  <span className="text-xs text-muted-foreground">{a.currency}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            {!action &&
              query.trim() &&
              items.map(
                (a) =>
                  a.holdings.length > 0 && (
                    <CommandGroup key={a.id} value={a.id} heading={a.name}>
                      {a.holdings.map(({ name, symbol }, index) => (
                        <CommandItem
                          key={index}
                          value={a.id + "-" + index}
                          keywords={[symbol, name]}
                          onSelect={() => navigate(accountPath(a.id))}
                        >
                          <span>{symbol}</span>
                          <span className="truncate text-muted-foreground">{name}</span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  ),
              )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
