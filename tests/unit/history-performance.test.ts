import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { dashboardHistory } from "@/components/dashboard/dashboard-history";
import { HistoryTable } from "@/components/history/history-table";

// Date and arithmetic checks below exercise the unlocked view.
vi.mock("@/components/layout/privacy-mode-context", () => ({
  usePrivacyMode: () => ({ privacyMode: false }),
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { date?: string }) => values?.date ?? key,
  useFormatter: () => ({
    dateTime: (date: Date, options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", ...options }).format(
        date,
      ),
  }),
  useLocale: () => "en",
}));

const snapshots = Array.from({ length: 1825 }, (_, i) => {
  const createdAt = new Date(Date.UTC(2022, 0, 1 + i)).toISOString();
  return {
    id: String(i),
    date: createdAt.slice(0, 10),
    createdAt,
    netWorth: i,
    totalAssets: i + 10,
    totalLiabilities: 10,
    baseCurrency: "USD",
    label: i === 0 ? "start" : null,
    note: i === 0 ? "note" : null,
  };
});

describe("history payload and ledger", () => {
  it("keeps a Taiwan New Year row, its month and its note on the same calendar date", () => {
    const markup = renderToStaticMarkup(
      createElement(HistoryTable, { snapshots: [snapshots[0]], baseCurrency: "USD" }),
    );
    expect(markup).toContain("JANUARY 2022");
    expect(markup).toContain(">Jan 1<");
    expect(markup).toContain('aria-label="Jan 1, 2022"');
  });

  it("renders just the latest batch without losing the change across its boundary", () => {
    const markup = renderToStaticMarkup(
      createElement(HistoryTable, { snapshots, baseCurrency: "USD" }),
    );
    expect(markup.match(/role="rowheader"/g)).toHaveLength(60);
    expect(markup.match(/\+\$1/g)).toHaveLength(60);
    expect(markup).not.toContain("noPreviousSnapshot");
    expect(markup).toContain("$1,824");
  });
  it("keeps full trend annotations and only sends edit IDs for the Taiwan year", () => {
    const rows = dashboardHistory(snapshots, new Date("2025-12-31T16:00:00Z"));
    expect(rows).toHaveLength(1825);
    expect(rows[0]).toEqual({
      date: "2022-01-01",
      netWorth: 0,
      totalAssets: 10,
      totalLiabilities: 10,
      label: "start",
      note: "note",
    });
    expect(rows.find((row) => row.date === "2025-12-31")).not.toHaveProperty("id");
    expect(rows.find((row) => row.date === "2026-01-01")).toHaveProperty("id");
    expect(JSON.stringify(rows).length).toBeLessThan(JSON.stringify(snapshots).length * 0.65);
  });
});
