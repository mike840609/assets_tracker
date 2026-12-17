"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { usePullToRefreshContext } from "@/components/layout/pull-to-refresh-context";

// Mirrors public/sw.js: the page announces itself once hydrated, and the worker
// answers with what became of the background fetch behind a cached launch.
export const NAV_READY_MESSAGE = "astt:nav-ready";

type RevalidationAction = "wait" | "refresh" | "reload" | "done";

const ACTIONS: Record<string, RevalidationAction> = {
  pending: "wait",
  fresh: "refresh",
  reload: "reload",
  kept: "done",
};

export function revalidationAction(data: unknown): RevalidationAction | null {
  if (typeof data !== "object" || data === null) return null;
  const { type, state } = data as { type?: unknown; state?: unknown };
  if (type !== "astt:nav-state" || typeof state !== "string") return null;
  return ACTIONS[state] ?? null;
}

/**
 * The service worker answers a launch with the page's last cached copy and
 * fetches a fresh one behind it. Spin the pull-to-refresh indicator meanwhile,
 * then refresh into the fresh render, or reload when the server now redirects.
 */
export function CachedPageRefresh() {
  const router = useRouter();
  const { setRefreshing } = usePullToRefreshContext();
  const [waiting, setWaiting] = useState(false);
  const [isRefreshing, startTransition] = useTransition();
  const busy = waiting || isRefreshing;

  useEffect(() => {
    if (!busy) return;
    setRefreshing(true);
    return () => setRefreshing(false);
  }, [busy, setRefreshing]);

  useEffect(() => {
    const container = navigator.serviceWorker;
    if (!container?.controller) return;

    const onMessage = (event: MessageEvent) => {
      const action = revalidationAction(event.data);
      if (!action) return;
      setWaiting(action === "wait");
      if (action === "refresh") startTransition(() => router.refresh());
      if (action === "reload") window.location.reload();
    };
    container.addEventListener("message", onMessage);
    container.startMessages();
    container.controller.postMessage({
      type: NAV_READY_MESSAGE,
      url: window.location.href.split("#")[0],
    });
    return () => container.removeEventListener("message", onMessage);
  }, [router]);

  return null;
}
