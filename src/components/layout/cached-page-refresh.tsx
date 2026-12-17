"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { usePullToRefreshContext } from "@/components/layout/pull-to-refresh-context";

// Mirrors public/sw.js: the page announces itself once hydrated, and the worker
// answers with what became of the background fetch behind a cached launch.
export const NAV_READY_MESSAGE = "astt:nav-ready";
// The worker settles a hung fetch itself, but its state dies with it (iOS stops
// a backgrounded worker); the indicator never spins past this.
const WAIT_LIMIT_MS = 20_000;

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

type CachedLaunchHandlers = {
  setWaiting: (waiting: boolean) => void;
  refresh: () => void;
  reload: () => void;
};

/** Asks the worker what became of this page's cached launch and follows the answer. */
export function followCachedLaunch(
  container: ServiceWorkerContainer | undefined,
  handlers: CachedLaunchHandlers,
  waitLimitMs = WAIT_LIMIT_MS,
): () => void {
  const controller = container?.controller;
  if (!container || !controller) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;

  const onMessage = (event: MessageEvent) => {
    const action = revalidationAction(event.data);
    if (!action) return;
    clearTimeout(timer);
    handlers.setWaiting(action === "wait");
    if (action === "wait") timer = setTimeout(() => handlers.setWaiting(false), waitLimitMs);
    if (action === "refresh") handlers.refresh();
    if (action === "reload") handlers.reload();
  };
  container.addEventListener("message", onMessage);
  container.startMessages();
  controller.postMessage({ type: NAV_READY_MESSAGE });
  return () => {
    clearTimeout(timer);
    container.removeEventListener("message", onMessage);
  };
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

  useEffect(
    () =>
      followCachedLaunch(navigator.serviceWorker, {
        setWaiting,
        refresh: () => startTransition(() => router.refresh()),
        reload: () => window.location.reload(),
      }),
    [router],
  );

  return null;
}
