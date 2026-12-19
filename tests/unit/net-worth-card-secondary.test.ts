import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en-US",
}));
const privacy = vi.hoisted(() => ({ enabled: false }));
vi.mock("@/components/layout/privacy-mode-context", () => ({
  usePrivacyMode: () => ({ privacyMode: privacy.enabled }),
}));
vi.mock("@/components/layout/density-context", () => ({
  useDensity: () => ({ density: "comfortable" }),
}));

import { BalanceComposition } from "@/components/dashboard/balance-composition";
import { NetWorthCard } from "@/components/dashboard/net-worth-card";

const summary = {
  totalAssets: 100,
  totalLiabilities: 20,
  netWorth: 80,
  baseCurrency: "USD",
  currencyExposure: [],
  accounts: [{ type: "ASSET", id: "a" }],
} as never;

describe("NetWorthCard secondary currency", () => {
  beforeEach(() => {
    privacy.enabled = false;
  });

  it("renders all three totals in the selected secondary currency", () => {
    const html = renderToStaticMarkup(
      createElement(NetWorthCard, { summary, secondaryCurrency: "JPY", secondaryRate: 150 }),
    );

    expect(html).toContain("¥12,000");
    expect(html).toContain("¥15,000");
    expect(html).toContain("¥3,000");
  });

  it("renders no secondary totals when disabled", () => {
    const html = renderToStaticMarkup(createElement(NetWorthCard, { summary }));

    expect(html).not.toContain("¥");
  });

  it("labels unavailable secondary rates without inventing a total", () => {
    const html = renderToStaticMarkup(
      createElement(NetWorthCard, { summary, secondaryCurrency: "JPY" }),
    );

    expect(html.match(/— JPY/g)).toHaveLength(3);
  });

  it("masks secondary totals in privacy mode", () => {
    privacy.enabled = true;
    const html = renderToStaticMarkup(
      createElement(NetWorthCard, { summary, secondaryCurrency: "JPY", secondaryRate: 150 }),
    );

    expect(html.match(/\*\*\*/g)).toHaveLength(6);
    expect(html).not.toContain("¥");
  });

  it("labels the static shares and provides account counts on mobile and desktop", () => {
    const html = renderToStaticMarkup(createElement(NetWorthCard, { summary }));
    expect(html).toContain(">USD<");
    expect(html.match(/accountCount/g)).toHaveLength(2);
    expect(html).toContain("83.3%");
    expect(html).not.toMatch(/<details|<summary|<button/);
    expect(html).not.toContain("sinceSnapshot");
  });

  it.each([60, 100])(
    "masks change and direction but retains the snapshot row for a baseline of %i",
    (previousNetWorth) => {
      privacy.enabled = true;
      const html = renderToStaticMarkup(
        createElement(NetWorthCard, {
          summary,
          previousNetWorth,
          previousSnapshotDate: "2026-01-02T00:00:00Z",
        }),
      );
      expect(html).toContain("sinceSnapshot");
      expect(html).toContain("hero-mesh-neutral");
      expect(html.match(/\*\*\*/g)).toHaveLength(5);
      expect(html).not.toMatch(/[%$]|hero-mesh-(positive|negative)|title=/);
    },
  );
});

describe("asset and liability composition", () => {
  function render(assets: number, liabilities: number, privacy = false) {
    return renderToStaticMarkup(
      createElement(BalanceComposition, { assets, liabilities, privacy }),
    );
  }

  it("shows only the complementary shares with accessible labels", () => {
    const html = render(65191, 1081);
    expect(html).toContain("98.4%");
    expect(html).toContain("1.6%");
    expect(html).not.toContain("1.66%");
    expect(html).toContain(">assets</dt>");
    expect(html).toContain(">liabilities</dt>");
  });

  it("keeps the shares complementary when liabilities exceed assets", () => {
    const html = render(100, 150);
    expect(html).toContain("40%");
    expect(html).toContain("60%");
    expect(html).not.toContain("150%");
  });

  it.each([
    [0, 50],
    [50, 0],
  ])("shows both shares for a single nonzero side %i and %i", (assets, liabilities) => {
    const html = render(assets, liabilities);
    expect(html).toContain("100%");
    expect(html).toContain(">0%</dd>");
    expect(html).not.toMatch(/NaN|∞|Infinity/);
  });

  it.each([
    [0, 0],
    [-10, 20],
    [30, -5],
  ])("skips invalid shares for %i and %i", (assets, liabilities) => {
    expect(render(assets, liabilities)).not.toMatch(/%|width:|NaN|∞|Infinity/);
  });

  it("does not round small balances away", () => {
    const html = render(100000, 1);
    expect(html).toContain("&lt;0.1%");
    expect(html).toContain("&gt;99.9%");
  });

  it("leaves no value or bar width in private markup", () => {
    const html = render(100, 20, true);
    expect(html).not.toMatch(/%|width:/);
    expect(html).toBe(render(20, 100, true));
    expect(html).toBe(render(0, 0, true));
  });
});
