import { expect, test } from "@playwright/test";
import {
  authenticateAnalysisFixture,
  cleanupAnalysisFixture,
  E2E_MOBILE_EMAIL,
  hasAnalysisFixtureDatabase,
  seedAnalysisFixture,
} from "./analysis-fixture";

test("analysis #history deep link still renders HistoryView on mobile", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "Mobile Chrome", "Mobile-only #history tab.");
  test.skip(!hasAnalysisFixtureDatabase(), "Populated Analysis QA requires DATABASE_URL.");
  const fixture = await seedAnalysisFixture(E2E_MOBILE_EMAIL, 61);

  try {
    await authenticateAnalysisFixture(page.context(), fixture);
    await page.goto("/analysis#history");
    await expect(page.getByText("All Snapshots")).toBeVisible({ timeout: 20_000 });
    const grid = page.getByRole("grid");
    const entry = grid.locator('[role="gridcell"][tabindex="0"]');
    await expect(entry).toHaveCount(1);
    const latest = await entry.getAttribute("data-date");
    await entry.press("Home");
    await expect(entry).toBeFocused();
    await entry.press("End");
    await expect(entry).toHaveAttribute("data-date", latest!);
    await entry.press("Enter");
    const selected = page.getByRole("region", { name: "Selected snapshot" });
    await expect(selected).toBeVisible();
    await entry.press("Escape");
    await expect(selected).toHaveCount(0);

    const table = page.getByRole("table");
    const rows = table.getByRole("rowheader");
    await expect(rows).toHaveCount(60);
    await table.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await expect(rows).toHaveCount(fixture.snapshotDates.length);
    await rows.last().getByRole("button").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("Net Worth Trend")).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Movement/ })).toHaveCount(0);
  } finally {
    await cleanupAnalysisFixture(fixture);
  }
});
