"use client";

import { useSyncExternalStore } from "react";

// SSR cannot observe the device preference. Keep initial markup identical,
// then resolve the media query before animating the dashboard.
const query = "(prefers-reduced-motion: reduce)";
function subscribe(update: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}

export function useDashboardReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
