"use client";

import { useEffect } from "react";
import { purgeNavCache } from "@/lib/nav-cache";

/**
 * Reaching /login (or /demo/expired, where a new demo starts without /login)
 * means this session is over. The service worker's
 * navigation cache holds fully rendered pages with real balances in them, so it
 * has to be dropped here — a server-action sign-out soft-navigates, which never
 * reaches the worker's own fetch handler.
 */
export function PurgeNavCache() {
  useEffect(() => {
    void purgeNavCache();
  }, []);

  return null;
}
