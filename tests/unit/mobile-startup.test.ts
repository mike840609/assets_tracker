import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TrendChartSkeleton } from "@/components/dashboard/trend-chart-skeleton";
import { DeferredDashboardSection } from "@/components/dashboard/deferred-dashboard-section";
import { allowsPrefetch, scheduleMobilePrefetch } from "@/components/layout/mobile-prefetch";

describe("dashboard startup", () => {
  it("keeps the heatmap loading pattern without generating hundreds of cells", () => {
    const html = renderToStaticMarkup(createElement(TrendChartSkeleton));
    expect(html.match(/heatmap-placeholder/g)).toHaveLength(2);
    expect(html.match(/data-slot="skeleton"/g)?.length).toBeLessThan(10);
  });

  it.each(["trend", "heatmap", "planning", "portfolio", "accounts"] as const)(
    "reserves space for %s on phones and preserves desktop HTML",
    (stage) => {
      const render = (mobile: boolean) => {
        const props = { mobile, stage, children: "section content" };
        return renderToStaticMarkup(createElement(DeferredDashboardSection, props));
      };
      const phone = render(true);
      expect(phone).not.toContain("section content");
      expect(phone).toContain('data-slot="skeleton"');
      expect(render(false)).toBe("section content");
    },
  );
});

describe("mobile route prefetch", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("respects Data Saver and slow connections", () => {
    expect(allowsPrefetch({ saveData: true, effectiveType: "4g" })).toBe(false);
    for (const effectiveType of ["slow-2g", "2g", "3g"]) {
      expect(allowsPrefetch({ effectiveType })).toBe(false);
    }
    expect(allowsPrefetch({ effectiveType: "4g" })).toBe(true);
    expect(allowsPrefetch()).toBe(true);
  });

  it("waits for idle, cancels on navigation and rechecks visibility before fetching", () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const requestIdleCallback = vi.fn((_cb: () => void) => 1);
    const cancelIdleCallback = vi.fn();
    vi.stubGlobal("navigator", { onLine: true });
    const doc = { visibilityState: "visible" };
    vi.stubGlobal("document", doc);
    vi.stubGlobal("window", {
      setTimeout,
      clearTimeout,
      requestIdleCallback,
      cancelIdleCallback,
      matchMedia: () => ({ matches: true }),
    });

    const cancel = scheduleMobilePrefetch(run);
    expect(requestIdleCallback).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(run).not.toHaveBeenCalled();
    cancel();
    expect(cancelIdleCallback).toHaveBeenCalledWith(1);

    scheduleMobilePrefetch(run);
    vi.runAllTimers();
    doc.visibilityState = "hidden";
    requestIdleCallback.mock.calls[1][0]();
    expect(run).not.toHaveBeenCalled();
    doc.visibilityState = "visible";
    scheduleMobilePrefetch(run);
    vi.runAllTimers();
    requestIdleCallback.mock.calls[2][0]();
    expect(run).toHaveBeenCalledOnce();
  });
});
