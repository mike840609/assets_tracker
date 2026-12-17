import { expect, test } from "@playwright/test";
import { CLIENT_STORAGE_KEYS } from "@/lib/client-storage";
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
    // /stocks only redirects to the Plan hub on mobile; nothing on the dashboard
    // should request it (its prefetch was blocked and cost a CSP report).
    const stocksRequests: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === "/stocks") stocksRequests.push(request.url());
    });
    // A short screen makes the portfolio reliably farther away than the preload margin.
    await page.setViewportSize({ width: 390, height: 600 });
    let requests = 0;
    await page.route("**/api/portfolio-events", (route) => {
      requests++;
      return route.fulfill({
        json: { data: [{ symbol: "MSFT", kind: "dividend", date: "2027-01-02" }] },
      });
    });
    // Record only a boolean, never the user's balance. Checking after the
    // chart settles would miss a count-up from zero on the first frame.
    await page.addInitScript((schemaKey) => {
      localStorage.setItem(schemaKey, "ocean");
      const checkTotal = () => {
        const total = document.querySelector<HTMLElement>('[data-testid="net-worth-card"] [title]');
        if (!total) {
          if (performance.now() < 15000) requestAnimationFrame(checkTotal);
          return;
        }
        performance.mark("first-total", {
          detail: total.firstElementChild?.textContent === total.title,
        });
      };
      requestAnimationFrame(checkTotal);
    }, CLIENT_STORAGE_KEYS.colorSchema.current);
    const response = await page.goto("/");
    const html = await response!.text();
    expect(html).not.toContain('role="gridcell"');
    expect(html).toContain("data-app-launch");
    await expect(page.locator('head link[rel="apple-touch-startup-image"]').first()).toBeAttached();
    const card = page.getByTestId("net-worth-card");
    await expect(card.locator("[title]").first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator("[data-app-launch]")).toHaveCount(0);
    // Restoring a non-green palette must leave the launch mark and header in sync.
    await expect(page.locator("html")).toHaveAttribute("data-color-schema", "ocean");
    const stops = page.locator("#mobile-icon-g stop");
    await expect(stops.first()).toHaveCSS("stop-color", "rgb(52, 211, 153)");
    await expect(stops.last()).toHaveCSS("stop-color", "rgb(6, 95, 70)");
    await expect(page.locator('link[rel="icon"][href^="data:"]')).toHaveCount(0);
    await expect(page.locator("main .recharts-area-curve").first()).toBeAttached();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (performance.getEntriesByName("first-total")[0] as PerformanceMark | undefined)?.detail,
        ),
      )
      .toBe(true);
    const overview = page.getByTestId("portfolio-overview-row");
    await expect(overview).toHaveCount(0);
    expect(requests).toBe(0);
    const main = page.getByRole("main");
    await main.evaluate((el) => {
      el.scrollTop = 400;
    });
    const grid = main.getByRole("grid");
    await expect(grid).toBeInViewport();
    await main.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await expect(overview).toBeVisible();
    await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "All Accounts" })).toBeVisible();
    await expect(main.getByRole("link", { name: "View full watchlist" })).toHaveAttribute(
      "href",
      "/goals",
    );
    expect(stocksRequests).toEqual([]);
    await main.evaluate((el) => {
      el.scrollTop = 0;
    });
    await expect(card).toBeInViewport();
    await expect(grid).toBeAttached();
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
