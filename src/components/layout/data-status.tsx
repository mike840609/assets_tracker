"use client";
import { startTransition, useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { refreshMarketData } from "@/lib/refresh-client";
import { resumeQueue } from "@/lib/resume-policy";

export function DataStatus({ demo, userId }: { demo: boolean; userId: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("dashboardActions");
  const [offline, setOffline] = useState(false);
  const [partial, setPartial] = useState(false);
  const [cache, setCache] = useState("");
  const [expired, setExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const nav = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    const stamp = Number(
      nav?.serverTiming?.find((entry) => entry.name === "astt-cache")?.description,
    );
    const dequeue = resumeQueue();
    function refreshPage() {
      startTransition(() => {
        router.refresh();
        setCache("");
      });
    }
    let away = document.hidden ? Date.now() : null;
    let active = true;
    let running = false;
    async function resume(elapsed: number) {
      const action = dequeue(elapsed, !document.hidden && !running && navigator.onLine);
      if (action === "keep") return;
      if (demo) {
        refreshPage();
        return;
      }
      running = true;
      try {
        const res = await fetch("/api/auth/session", {
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
        });
        if (!active) return;
        if (res.status === 401 || (res.ok && (await res.json())?.user?.id !== userId)) {
          setExpired(true);
          return;
        }
        if (!res.ok) throw new Error();
        setExpired(false);
        setFailed(false);
        if (action === "refresh") {
          setBusy(true);
          const outcome = await refreshMarketData();
          if (!active) return;
          setFailed(
            outcome.status === "error" ||
              ("ratesFetchFailed" in outcome && outcome.ratesFetchFailed),
          );
        }
        if (active) refreshPage();
      } catch {
        if (active) setFailed(true);
      } finally {
        running = false;
        if (active) {
          setBusy(false);
          void resume(0);
        }
      }
    }
    function visibility() {
      if (document.hidden) {
        away = Date.now();
        return;
      }
      if (away !== null) {
        void resume(Date.now() - away);
        away = null;
      }
    }
    function connectivity() {
      setOffline(!navigator.onLine);
    }
    function reconnect() {
      connectivity();
      void resume(30000);
    }
    function quotes(event: Event) {
      setPartial((event as CustomEvent<boolean>).detail);
      setFailed(false);
    }
    function init() {
      connectivity();
      if (stamp && nav && new URL(nav.name).pathname === location.pathname)
        setCache(new Date(stamp).toLocaleString());
    }
    init();
    window.addEventListener("online", reconnect);
    window.addEventListener("offline", connectivity);
    window.addEventListener("prices:partial", quotes);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      active = false;
      window.removeEventListener("online", reconnect);
      window.removeEventListener("offline", connectivity);
      window.removeEventListener("prices:partial", quotes);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [router, demo, userId]);
  useEffect(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    if (nav && new URL(nav.name).pathname !== pathname) startTransition(() => setCache(""));
  }, [pathname]);
  const message = offline
    ? [t("offline"), cache].filter(Boolean).join(" · ")
    : busy
      ? t("refreshing")
      : failed
        ? t("refreshFailed")
        : partial
          ? t("partial")
          : cache
            ? t("cachedPage", { time: cache })
            : null;
  if (!message && !expired) return null;
  return (
    <div role="status" className="bg-muted px-4 py-2 text-center text-xs">
      {expired ? (
        <a className="underline" href="/login" target="_blank" rel="noopener">
          {t("expired")}
        </a>
      ) : (
        message
      )}
    </div>
  );
}
