"use client";

import { useState, useEffect, useRef } from "react";
import { useIsViewportReady } from "@/hooks/use-is-mobile";
import { useReducedMotion } from "framer-motion";

export function useCountUp(end: number, duration: number = 1000, initialValue = 0) {
  // Always hydrate the server's starting value, even when the browser
  // already knows that animations are disabled.
  const ready = useIsViewportReady();
  const reducedMotion = useReducedMotion();
  const shouldReduceMotion = ready && reducedMotion;
  const [count, setCount] = useState(initialValue);
  // Refreshes always animate from the last displayed value.
  const fromRef = useRef(initialValue);

  useEffect(() => {
    if (!ready) return;
    if (shouldReduceMotion) {
      // The returned value is `end` via the ternary below, so there's nothing to
      // animate or set here; just remember it as the next start point.
      fromRef.current = end;
      return;
    }

    const from = fromRef.current;
    if (from === end) return;
    let cancelled = false;
    let startTimestamp: number | null = null;
    const step = (timestamp: number) => {
      if (cancelled) return;
      if (startTimestamp === null) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      // easeOutCubic — decelerates the way iOS does
      const ease = 1 - Math.pow(1 - progress, 3);
      const value = from + (end - from) * ease;
      setCount(value);
      fromRef.current = value;
      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        fromRef.current = end;
      }
    };
    window.requestAnimationFrame(step);
    return () => {
      cancelled = true;
    };
  }, [end, duration, ready, shouldReduceMotion]);

  return shouldReduceMotion ? end : count;
}
