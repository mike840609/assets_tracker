"use client";

import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import {
  indicatorTranslate,
  INDICATOR_HIDDEN_Y,
  INDICATOR_REST_Y,
  usePullToRefreshContext,
} from "./pull-to-refresh-context";

const TICKS = Array.from({ length: 12 }, (_, index) => index);

export function PullToRefreshIndicator() {
  const { refreshing, registerIndicatorRef } = usePullToRefreshContext();

  return (
    <div
      className={cn(
        "md:hidden pointer-events-none fixed left-1/2 z-[60] flex items-center justify-center",
        "h-9 w-9 rounded-full bg-background/90 border border-border/50 shadow-md backdrop-blur-md",
        "opacity-0",
      )}
      style={{
        top: "env(safe-area-inset-top)",
        transform: refreshing
          ? indicatorTranslate(INDICATOR_REST_Y)
          : indicatorTranslate(INDICATOR_HIDDEN_Y),
        opacity: refreshing ? 1 : 0,
      }}
      ref={registerIndicatorRef}
      data-refreshing={refreshing || undefined}
      aria-hidden
    >
      <span className="refresh-ticks">
        {TICKS.map((index) => (
          <span key={index} style={{ "--i": index } as CSSProperties} />
        ))}
      </span>
    </div>
  );
}
