"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent } from "react";

// Consume only the action owned by this form. Back/forward must not reopen a dismissed sheet.
export function consumeAction(url: URL, action: string) {
  if (url.searchParams.get("quick") !== action) return false;
  url.searchParams.delete("quick");
  return true;
}

export function useQuickAction(
  action: "account" | "holding" | "cash" | "balance" | "buy",
  open: () => void,
) {
  // The sidebar can target a form on the already mounted page.
  const quick = useSearchParams().get("quick");
  const activate = useEffectEvent(open);
  useEffect(() => {
    if (quick !== action) return;
    const url = new URL(window.location.href);
    if (!consumeAction(url, action)) return;
    window.history.replaceState(null, "", url);
    activate();
  }, [action, quick]);
}
