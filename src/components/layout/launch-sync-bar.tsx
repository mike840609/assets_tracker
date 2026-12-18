"use client";

import { usePullToRefreshContext } from "./pull-to-refresh-context";

/** A hairline across the top while a page shown from the cache fetches its fresh copy. */
export function LaunchSyncBar() {
  const { syncing } = usePullToRefreshContext();

  return (
    <div
      aria-hidden
      data-syncing={syncing || undefined}
      className="launch-sync-bar pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-[60] h-0.5 overflow-hidden opacity-0 transition-opacity duration-200 data-[syncing]:opacity-100"
    />
  );
}
