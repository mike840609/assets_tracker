import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AccountsRow } from "@/components/dashboard/accounts-row";
import { AccountsRowSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { describe, expect, it } from "vitest";

const dashboardSource = readFileSync("src/components/dashboard/dashboard-content.tsx", "utf8");
const heatmapSource = readFileSync("src/components/analysis/portfolio-heatmap.tsx", "utf8");

describe("dashboard portfolio layout", () => {
  it("aligns the composition card with the desktop overview row and fills it internally", () => {
    expect(dashboardSource).toContain("<PortfolioHeatmap summary={summary} fillHeight />");
    expect(dashboardSource).toContain("lg:[&>*]:flex-1");
    expect(dashboardSource).toContain("lg:[&>*]:min-h-0");
    expect(dashboardSource).toContain("lg:min-h-0");
    expect(dashboardSource).toContain("lg:contain-size");
    expect(heatmapSource).not.toContain('fillHeight && "lg:h-full"');
    expect(heatmapSource).toContain('fillHeight && "lg:flex lg:min-h-0 lg:flex-1 lg:flex-col"');
    expect(heatmapSource).toContain('fillHeight && "lg:min-h-0 lg:flex-1"');
    expect(heatmapSource.match(/fillHeight && "lg:flex lg:min-h-0 lg:flex-col"/g)).toHaveLength(2);
  });

  it("uses a separate 8/4 row with concentration first in phone reading order", () => {
    const html = renderToStaticMarkup(
      createElement(AccountsRow, { concentration: "Positions", accounts: "Accounts" }),
    );
    expect(html).toContain("items-start");
    expect(html).toContain("lg:col-span-4 lg:col-start-9");
    expect(html).toContain("lg:col-span-8 lg:col-start-1");
    expect(html.indexOf("Positions")).toBeLessThan(html.indexOf("Accounts"));
  });

  it("leaves no empty column when there are no positions", () => {
    const html = renderToStaticMarkup(
      createElement(AccountsRow, { concentration: null, accounts: "Accounts" }),
    );
    expect(html).toContain("col-span-full");
    expect(html).not.toContain("lg:col-span-4");
  });

  it("reserves the same columns while the account details load", () => {
    const html = renderToStaticMarkup(createElement(AccountsRowSkeleton));
    expect(html).toContain("portfolio-concentration-skeleton");
    expect(html).toContain("lg:col-span-4 lg:col-start-9");
    expect(html).toContain("lg:col-span-8 lg:col-start-1");
  });
});
