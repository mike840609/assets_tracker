"use client";

import { startTransition, useEffect, useRef, useState, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";

// Keep the existing server reads shared. On phones mount the client subtree
// only when needed. Once revealed, it stays mounted across scrolls and edits.
export function DeferredDashboardSection({
  mobile,
  stage,
  children,
}: {
  mobile: boolean;
  stage: "planning" | "portfolio" | "accounts";
  children: ReactNode;
}) {
  const [ready, setReady] = useState(!mobile);
  const placeholder = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = placeholder.current;
    if (ready || !node) return;

    const reveal = () => startTransition(() => setReady(true));
    if (
      stage === "planning" ||
      window.matchMedia("(min-width: 768px)").matches ||
      typeof IntersectionObserver === "undefined"
    ) {
      const frame = requestAnimationFrame(reveal);
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect();
          reveal();
        }
      },
      { root: node.closest("main"), rootMargin: "0px 0px 400px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ready, stage]);

  if (ready) return children;
  return (
    <div ref={placeholder} aria-hidden className="grid gap-3 sm:gap-6">
      {stage === "portfolio" ? (
        <>
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </>
      ) : (
        <Skeleton className={stage === "planning" ? "h-[480px] rounded-2xl" : "h-56 rounded-2xl"} />
      )}
    </div>
  );
}
