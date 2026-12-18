import { createElement, type ComponentProps, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MarketStatus } from "@/components/dashboard/market-status";

vi.mock("next-intl", () => ({
  useLocale: () => "en-US",
  useTranslations: () => (key: string, values?: { age?: string }) => values?.age ?? key,
}));
vi.mock("@/lib/timer-lifecycles", () => ({
  getFreshnessClockServerSnapshot: () => Date.parse("2026-12-15T12:34:00Z"),
  getFreshnessClockSnapshot: vi.fn(),
  subscribeToFreshnessClock: vi.fn(),
  refreshFreshnessClock: vi.fn(),
}));
// Render the portal contents inline to check the trigger and the disclosure together.
vi.mock("@/components/dashboard/detail-popover", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/dashboard/detail-popover")>()),
  DetailPopover: ({ trigger, children }: { trigger: ReactNode; children: ReactNode }) =>
    createElement("div", null, trigger, createElement("dl", null, children)),
}));

const latest = "2026-12-15T12:33:00.000Z";
const fresh = { symbol: "AAPL", updatedAt: latest, quotedAt: null, delayMinutes: null };
const stale = { ...fresh, symbol: "TSLA", updatedAt: "2026-07-15T12:33:00.000Z" };
function renderStatus(props: Partial<ComponentProps<typeof MarketStatus>> = {}) {
  return renderToStaticMarkup(
    createElement(MarketStatus, {
      freshness: {
        lastPriceUpdate: latest,
        missing: 0,
        lastExchangeRateUpdate: null,
        quotes: [fresh],
      },
      online: true,
      refreshing: false,
      result: null,
      ...props,
    }),
  );
}

describe("holding quote status", () => {
  it.each([true, false])(
    "shows the recent age and lists only outdated symbols (dashboard=%s)",
    (dashboard) => {
      const html = renderStatus({
        dashboard,
        freshness: {
          lastPriceUpdate: latest,
          missing: 0,
          lastExchangeRateUpdate: null,
          quotes: [fresh, stale],
        },
      });
      expect(html).toContain("1 minute ago");
      expect(html).toContain("staleQuotes");
      expect(html).toContain("TSLA");
      expect(html).toContain(stale.updatedAt);
      expect(html).not.toContain("AAPL");
    },
  );
  it("distinguishes trade times from sync times without inventing a delay", () => {
    const trade = "2026-12-15T12:13:00.000Z";
    const html = renderStatus({
      freshness: {
        lastPriceUpdate: latest,
        missing: 0,
        lastExchangeRateUpdate: null,
        quotes: [
          { ...fresh, symbol: "2330.TW", quotedAt: trade, delayMinutes: 20 },
          { ...fresh, quotedAt: latest, delayMinutes: 0 },
        ],
      },
    });
    expect(html).toContain(trade);
    expect(html).toContain(latest);
    expect(html).toContain("2330.TW");
    expect(html.match(/quoteDelay/g)).toHaveLength(1);
    expect(renderStatus()).not.toContain("quoteTimes");
  });
  it("keeps the holding timestamp clear when only watchlist quotes failed", () => {
    const html = renderStatus({ result: { status: "error", failedHoldings: 0 } });
    expect(html).toContain("1 minute ago");
    expect(html).not.toContain("text-warning");
  });
  it("prioritizes offline, refreshing and failed states without discarding the saved time", () => {
    for (const [state, html] of [
      ["offline", renderStatus({ online: false })],
      ["refreshing", renderStatus({ refreshing: true })],
      ["error", renderStatus({ result: { status: "error", failedHoldings: 1 } })],
    ]) {
      expect(html).toContain(state);
      expect(html).toContain(latest);
    }
  });
});
