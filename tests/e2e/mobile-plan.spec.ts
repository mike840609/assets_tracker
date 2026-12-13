import { expect, test } from "@playwright/test";

test.describe("mobile Plan hub", () => {
  test("mobile bottom dock opens Plan with Watchlist first", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "Mobile Chrome", "Mobile-only navigation flow");

    await page.goto("/accounts");

    const bottomNav = page
      .locator("nav")
      .filter({ has: page.getByRole("button", { name: "Accounts" }) });
    await expect(bottomNav).toBeVisible();
    await expect(bottomNav.getByRole("button", { name: "Plan" })).toBeVisible();
    await expect(bottomNav.getByRole("button", { name: "Goals" })).toHaveCount(0);

    await bottomNav.getByRole("button", { name: "Plan" }).click();
    await expect(page).toHaveURL(/\/goals$/);
    await expect(page.getByRole("heading", { name: "Plan" })).toBeVisible();

    const tablist = page.getByRole("tablist");
    await expect(tablist.getByRole("tab")).toHaveText([
      "Watchlist",
      "Goals",
      "Projections",
      "Calendar",
    ]);
    await expect(tablist.getByRole("tab", { name: "Watchlist" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("button", { name: "Add stock" }).first()).toBeVisible();
  });

  test("mobile Plan subtabs switch and projection hash deep-link works", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "Mobile Chrome", "Mobile-only tab flow");

    await page.goto("/goals");
    const tablist = page.getByRole("tablist");

    await tablist.getByRole("tab", { name: "Goals" }).click();
    await expect(tablist.getByRole("tab", { name: "Goals" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page).toHaveURL(/\/goals\?tab=goals$/);
    await expect(page.getByRole("button", { name: "New Goal" }).first()).toBeVisible();

    await tablist.getByRole("tab", { name: "Projections" }).click();
    await expect(tablist.getByRole("tab", { name: "Projections" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page).toHaveURL(/\/goals\?tab=projections$/);

    await page.goto("/goals#projections");
    await expect(page).toHaveURL(/\/goals\?tab=projections$/);
    await expect(tablist.getByRole("tab", { name: "Projections" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("mobile dashboard Plan links open their own tab", async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== "Mobile Chrome", "Mobile-only tab flow");

    // A fresh install shows onboarding instead of the Plan cards; one account is enough.
    const response = await request.post("/api/accounts", {
      data: {
        name: `E2E plan links ${Date.now()}`,
        type: "ASSET",
        category: "BANK",
        currency: "USD",
        cashBalance: 1000,
      },
    });
    expect(response.status()).toBe(201);
    const { id } = (await response.json()).data;
    try {
      // Goal-less users get ProjectionEntryCard, others the in-card link; both lead here.
      await page.goto("/");
      await page.locator('main a[href*="projections"]').first().tap();
      await expect(page).toHaveURL(/\/goals\?tab=projections$/);
      await expect(
        page.getByRole("tablist").getByRole("tab", { name: "Projections" }),
      ).toHaveAttribute("aria-selected", "true");
    } finally {
      await request.delete(`/api/accounts/${id}`, { maxRetries: 2 });
    }
  });

  test("inactive mobile panels stay unmounted until their tab is selected", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "Mobile Chrome", "Mobile-only panel mounting check");

    await page.goto("/goals");

    const panelContent = (tab: string) => page.locator(`#mobile-plan-panel-${tab} > *`);

    await expect(panelContent("goals")).toHaveCount(0);
    await expect(panelContent("projections")).toHaveCount(0);
    await expect(panelContent("calendar")).toHaveCount(0);

    await page.getByRole("tab", { name: "Goals" }).click();
    await expect(panelContent("goals")).toHaveCount(1);

    await page.getByRole("tab", { name: "Projections" }).click();
    await expect(panelContent("goals")).toHaveCount(0);
    await expect(panelContent("projections")).toHaveCount(1);
    await expect(panelContent("projections").getByRole("status")).toHaveCount(0);
    await expect(
      panelContent("projections").getByText(
        /Projection Assumptions|Projections are waiting on history|Give the projection engine a portfolio/,
      ),
    ).toBeVisible();
    await expect(panelContent("calendar")).toHaveCount(0);
  });

  test("Calendar is the fourth Plan tab and calendar deep links preserve state", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "Mobile Chrome", "Mobile-only calendar flow");

    await page.goto("/goals?month=2026-08&date=2026-08-12#calendar");
    const tablist = page.getByRole("tablist");
    const calendarTab = tablist.getByRole("tab", { name: "Calendar" });
    await expect(calendarTab).toHaveAttribute("aria-selected", "true");
    await expect(page).toHaveURL(/\/goals\?month=2026-08&date=2026-08-12&tab=calendar$/);
    await expect(page.getByRole("grid")).toBeVisible();

    await page.getByRole("button", { name: "Next month" }).click();
    await expect(page).toHaveURL(/\/goals\?month=2026-09&date=2026-09-12&tab=calendar$/);

    await page.goto("/calendar?month=2026-08&date=2026-08-12");
    await expect(page).toHaveURL(/\/goals\?month=2026-08&date=2026-08-12&tab=calendar$/);
    await expect(calendarTab).toHaveAttribute("aria-selected", "true");
  });
});

test.describe("desktop plan split", () => {
  test("desktop Goals and Watchlist remain separate pages", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "Desktop-only navigation check");

    await page.goto("/goals");
    await expect(page.getByRole("heading", { name: "Goals", exact: true })).toBeVisible();
    await expect(page.getByRole("tablist")).toHaveCount(0);

    await page.goto("/stocks");
    // exact: the StocksOnboarding heading ("Start a watchlist from…") also matches a
    // substring-based "Watchlist" heading query.
    // The page title + subtitle render from `stocks.title` / `stocks.subtitle` regardless of
    // watchlist contents, so this is independent of any items a parallel stocks.spec.ts test
    // may have left on the shared test user. Use a generous first-assertion timeout because the
    // preview deployment can be cold on the first request.
    await expect(page.getByRole("heading", { name: "Watchlist", exact: true })).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page
        .getByRole("main")
        .getByText("Track stocks from a chosen price and date.", { exact: true }),
    ).toBeVisible();
  });

  test("desktop UA below 768px still opens the Plan hub tab from the URL", async ({
    page,
  }, testInfo) => {
    // The server only selects mobile tabs for mobile user agents; a narrow desktop
    // window (or iPadOS Safari) must still render the tab named in the URL.
    test.skip(testInfo.project.name !== "chromium", "Needs a desktop user agent");
    await page.setViewportSize({ width: 744, height: 1024 });

    await page.goto("/goals?tab=calendar");
    const tablist = page.getByRole("tablist");
    await expect(tablist.getByRole("tab", { name: "Calendar" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("button", { name: "Add entry" }).first()).toBeVisible();

    await tablist.getByRole("tab", { name: "Goals" }).click();
    await expect(page).toHaveURL(/\/goals\?tab=goals$/);
    await expect(page.getByRole("button", { name: "New Goal" }).first()).toBeVisible();
  });
});
