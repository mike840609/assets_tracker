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
  const cancelRestore = useRef<(() => void) | null>(null);
  // When leaving an account detail via the dock, keep its parent list as
  // the tab destination. Pushing the detail after another tab would make
  // Back return to the wrong tab and lose the list's filters.
  const parent = useRef<{ detail: string; url: string; top: number } | null>(null);
  useLayoutEffect(() => {
    const main = getMain();
    if (!main || pathname !== "/accounts") return;
    parent.current = null;
    function remember(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (link && link.origin === location.origin && /^\/accounts\/[^/]+$/.test(link.pathname)) {
        parent.current = {
          detail: link.pathname,
          url: location.pathname + location.search + location.hash,
          top: main!.scrollTop,
        };
      }
    }
    main.addEventListener("click", remember, true);
    return () => main.removeEventListener("click", remember, true);
  }, [getMain, pathname]);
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
      cancelRestore.current = null;
    }
    function restore() {
      if (!main || !target) return;
      main.scrollTo({ top: target.top, behavior: "instant" });
      main.dispatchEvent(new Event("tab-scroll-restored"));
      if (main.scrollTop >= target.top - 1) stop();
    }
    cancelRestore.current = stop;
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
    cancelRestore.current?.();
    if (current === next) {
      main?.scrollTo({
        top: 0,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
      return null;
    }
    if (current)
      tabs.current.set(
        current,
        parent.current?.detail === pathname
          ? parent.current
          : {
              url: location.pathname + location.search + location.hash,
              top: main?.scrollTop ?? 0,
            },
      );
    const saved = tabs.current.get(next);
    const url = tabDestination(next, saved?.url);
    pending.current = { url, top: saved?.top ?? 0 };
    return url;
  };
}
