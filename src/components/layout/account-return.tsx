"use client";

import { createContext, useContext, useRef, useLayoutEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { usePullToRefreshContext } from "./pull-to-refresh-context";

const AccountReturn = createContext<(() => void) | null>(null);

export function useAccountReturn() {
  const goBack = useContext(AccountReturn);
  const router = useRouter();
  return goBack ?? (() => router.replace("/accounts"));
}

export function AccountReturnProvider({ children }: { children: React.ReactNode }) {
  const { getMain } = usePullToRefreshContext();
  const pathname = usePathname();
  const router = useRouter();
  const source = useRef<{ from: string; to: string; top: number } | null>(null);
  useLayoutEffect(() => {
    const main = getMain();
    if (!main) return;
    const saved = source.current;
    let observer: ResizeObserver | undefined;
    if (saved && pathname !== saved.to) {
      source.current = null;
      if (pathname === saved.from) {
        const restore = () => {
          main.scrollTop = saved.top;
          if (main.scrollTop >= saved.top - 1) observer?.disconnect();
        };
        observer = new ResizeObserver(restore);
        if (main.lastElementChild) observer.observe(main.lastElementChild);
        restore();
      }
    }
    function remember(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (
        link &&
        link.origin === location.origin &&
        /^\/accounts\/[^/]+$/.test(link.pathname) &&
        link.pathname !== pathname
      ) {
        source.current = { from: pathname, to: link.pathname, top: main!.scrollTop };
      }
    }
    const stop = () => observer?.disconnect();
    main.addEventListener("click", remember, true);
    main.addEventListener("wheel", stop);
    main.addEventListener("touchstart", stop);
    return () => {
      stop();
      main.removeEventListener("click", remember, true);
      main.removeEventListener("wheel", stop);
      main.removeEventListener("touchstart", stop);
    };
  }, [pathname, getMain]);
  function back() {
    if (source.current?.to === pathname) router.back();
    else router.replace("/accounts");
  }
  return <AccountReturn.Provider value={back}>{children}</AccountReturn.Provider>;
}
