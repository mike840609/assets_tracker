"use client";

import { useEffect, useRef } from "react";
import {
  HANG_OFFSET,
  indicatorTranslate,
  INDICATOR_HIDDEN_Y,
  usePullToRefreshContext,
} from "./pull-to-refresh-context";
import { hapticTick } from "@/lib/haptics";

export const THRESHOLD = 70;
const MAX_PULL = 120;

interface Props {
  onRefresh: () => Promise<void> | void;
  children: React.ReactNode;
}

export function dampedPull(deltaY: number): number {
  if (deltaY <= 0) return 0;
  return Math.min(deltaY * 0.5, MAX_PULL);
}

export function applyPullTransform(
  mainElement: HTMLElement,
  indicatorElement: HTMLElement,
  offset: number,
  isRefreshing: boolean,
): void {
  if (offset <= 0 && !isRefreshing) {
    mainElement.style.transform = "";
    indicatorElement.style.opacity = "0";
    indicatorElement.style.transform = "translate(-50%, 0px)";
    setPullProgress(indicatorElement, 0);
    return;
  }

  const clampedOffset = Math.min(offset, HANG_OFFSET);
  mainElement.style.transform = clampedOffset > 0 ? `translateY(${clampedOffset}px)` : "";
  indicatorElement.style.opacity = String(Math.min(offset / THRESHOLD, 1));
  setPullProgress(indicatorElement, offset);
  // Vertical centre of the gap opened above the page (h-9 = 36px indicator)
  const indicatorRestY = (HANG_OFFSET - 36) / 2;
  indicatorElement.style.transform = `translate(-50%, ${
    isRefreshing ? indicatorRestY : offset - 44
  }px)`;
}

/** Drives the indicator's ticks: --pull is the share of the threshold reached; data-armed marks release-to-refresh. */
export function setPullProgress(indicatorElement: HTMLElement, offset: number): void {
  indicatorElement.style.setProperty("--pull", String(Math.min(offset / THRESHOLD, 1)));
  if (offset >= THRESHOLD) indicatorElement.dataset.armed = "";
  else delete indicatorElement.dataset.armed;
}

export function PullToRefresh({ onRefresh, children }: Props) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { refreshing, setRefreshing, getMain, getIndicator } = usePullToRefreshContext();
  const refreshingRef = useRef(false);

  useEffect(() => {
    refreshingRef.current = refreshing;
  }, [refreshing]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    if (!isMobile) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    let startX = 0;
    let startY = 0;
    let active = false;
    let currentPull = 0;
    let rafId: number | null = null;

    const resetPullStyles = () => {
      const main = getMain();
      const indicator = getIndicator();

      main?.style.removeProperty("transform");
      indicator?.style.setProperty("transform", indicatorTranslate(INDICATOR_HIDDEN_Y));
      indicator?.style.setProperty("opacity", "0");
      if (indicator) setPullProgress(indicator, 0);
    };

    const cancelPull = () => {
      if (!active) return;
      active = false;
      currentPull = 0;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
      resetPullStyles();
    };

    const onAdditionalTouch = (event: TouchEvent) => {
      if (event.touches.length > 1) cancelPull();
    };

    const onTouchStart = (event: TouchEvent) => {
      const scrollTop = getMain()?.scrollTop ?? window.scrollY;
      if (refreshingRef.current || event.touches.length !== 1 || scrollTop > 0) return;
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
      active = true;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!active) return;
      const dx = Math.abs(event.touches[0].clientX - startX);
      const dy = event.touches[0].clientY - startY;
      if (Math.max(dx, Math.abs(dy)) < 8) {
        currentPull = 0;
      } else if (event.touches.length !== 1 || dy <= dx) {
        cancelPull();
        return;
      } else {
        currentPull = dampedPull(dy);
      }
      if (reduceMotion.matches) return;
      if (rafId === null) {
        rafId = requestAnimationFrame(() => {
          rafId = null;
          const mainElement = getMain();
          const indicatorElement = getIndicator();
          if (mainElement && indicatorElement) {
            applyPullTransform(mainElement, indicatorElement, currentPull, refreshingRef.current);
          }
        });
      }
    };

    const onTouchEnd = async (event: TouchEvent) => {
      if (!active) return;
      const shouldRefresh = event.touches.length === 0 && currentPull >= THRESHOLD;
      cancelPull();
      if (!shouldRefresh || refreshingRef.current) return;

      refreshingRef.current = true;
      hapticTick();
      setRefreshing(true);
      try {
        await onRefresh();
      } finally {
        refreshingRef.current = false;
        setRefreshing(false);
      }
    };

    document.addEventListener("touchstart", onAdditionalTouch, { capture: true, passive: true });
    wrapper.addEventListener("touchstart", onTouchStart, { passive: true });
    wrapper.addEventListener("touchmove", onTouchMove, { passive: true });
    wrapper.addEventListener("touchend", onTouchEnd, { passive: true });
    wrapper.addEventListener("touchcancel", cancelPull, { passive: true });

    return () => {
      document.removeEventListener("touchstart", onAdditionalTouch, true);
      wrapper.removeEventListener("touchstart", onTouchStart);
      wrapper.removeEventListener("touchmove", onTouchMove);
      wrapper.removeEventListener("touchend", onTouchEnd);
      wrapper.removeEventListener("touchcancel", cancelPull);
      cancelPull();
    };
  }, [getIndicator, getMain, onRefresh, setRefreshing]);

  return <div ref={wrapperRef}>{children}</div>;
}
