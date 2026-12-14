import { expect, test } from "@playwright/test";
import {
  authenticateAnalysisFixture,
  cleanupAnalysisFixture,
  hasAnalysisFixtureDatabase,
  seedAnalysisFixture,
} from "./analysis-fixture";

test("mobile dashboard loads the visible total first and reveals lower cards once", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "Mobile Chrome" || !hasAnalysisFixtureDatabase());
  const fixture = await seedAnalysisFixture("e2e-dashboard-startup@preview.local");
  try {
    await authenticateAnalysisFixture(page.context(), fixture);
    // A short screen makes the portfolio reliably farther away than the preload margin.
    await page.setViewportSize({ width: 390, height: 600 });
    let requests = 0;
    await page.route("**/api/portfolio-events", (route) => {
      requests++;
      return route.fulfill({
        json: { data: [{ symbol: "MSFT", kind: "dividend", date: "2027-01-02" }] },
      });
    });
    await page.goto("/");
    const card = page.getByTestId("net-worth-card");
    await expect(card.locator("p[title]").first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator("main .recharts-area-curve").first()).toBeAttached();
    const overview = page.getByTestId("portfolio-overview-row");
    await expect(overview).toHaveCount(0);
    expect(requests).toBe(0);
    const main = page.getByRole("main");
    await main.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await expect(overview).toBeVisible();
    await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "All Accounts" })).toBeVisible();
    await main.evaluate((el) => {
      el.scrollTop = 0;
    });
    await expect(card).toBeInViewport();
    await expect(overview).toBeAttached();
    await overview.scrollIntoViewIfNeeded();
    await expect(overview).toBeInViewport();
    expect(requests).toBe(1);
    await card.scrollIntoViewIfNeeded();
    await page.locator("header").getByRole("button", { name: "Hide values" }).tap();
    await expect(card.locator("[title]")).toHaveCount(0);
    await page.reload();
    await expect(page.locator("header").getByRole("button", { name: "Show values" })).toBeVisible();
    await expect(card).toContainText("***");
    await expect(card.locator("[title]")).toHaveCount(0);
  } finally {
    await cleanupAnalysisFixture(fixture);
  }
});
