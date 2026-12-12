"use client";
import { useLayoutEffect, useRef } from "react";
import { usePullToRefreshContext } from "./pull-to-refresh-context";

export function tabDestination(root: string, previous?: string) {
  if (!previous) return root;
  const path = previous.split(/[?#]/)[0];
  return path === root || (root !== "/" && path.startsWith(root + "/")) ? previous : root;
}

// Keep history in the authenticated layout only. Never write search terms to storage.
export function useMobileTabs(pathname: string) {
  const { getMain } = usePullToRefreshContext();
  const tabs = useRef(new Map<string, { url: string; top: number }>());
  const pending = useRef<{ url: string; top: number } | null>(null);
  useLayoutEffect(() => {
    const target = pending.current;
    const main = getMain();
    pending.current = null;
    if (!main || !target || pathname !== target.url.split(/[?#]/)[0]) return;
    // Streaming can initially render a much shorter skeleton.
    const observer = new ResizeObserver(restore);
    function stop() {
      observer.disconnect();
    }
    function restore() {
      if (!main || !target) return;
      main.scrollTo({ top: target.top, behavior: "instant" });
      if (main.scrollTop >= target.top - 1) stop();
    }
    if (main.lastElementChild) observer.observe(main.lastElementChild);
    restore();
    const timer = setTimeout(stop, 5000);
    main.addEventListener("touchstart", stop);
    main.addEventListener("wheel", stop);
    return () => {
      clearTimeout(timer);
      stop();
      main.removeEventListener("touchstart", stop);
      main.removeEventListener("wheel", stop);
    };
  }, [pathname, getMain]);
  return (current: string | undefined, next: string) => {
    const main = getMain();
    if (current === next) {
      main?.scrollTo({
        top: 0,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
      return null;
    }
    if (current)
      tabs.current.set(current, {
        url: location.pathname + location.search + location.hash,
        top: main?.scrollTop ?? 0,
      });
    const saved = tabs.current.get(next);
    const url = tabDestination(next, saved?.url);
    pending.current = { url, top: saved?.top ?? 0 };
    return url;
  };
}
