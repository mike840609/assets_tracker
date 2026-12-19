/**
 * R21 — Playwright smoke E2E
 *
 * Covers the three must-work paths:
 *   1. Unauthenticated visitor → /login → sign-in (preview-credentials stub) → /
 *   2. Create account → add holding via symbol search → holding appears
 *   3. Dashboard loads with net-worth card + trend chart
 *
 * Auth strategy: Preview auth uses Next.js's built-in Credentials provider,
 * explicitly enabled with PREVIEW_AUTH_ENABLED=true for the production-mode
 * local E2E build. This avoids needing real Google tokens in CI while still
 * exercising the full NextAuth session-creation path. The global-setup logs
 * in once and saves storage state; tests 2 & 3 reuse that state.
 */

import { test, expect } from "@playwright/test";

// ---------------------------------------------------------------------------
// Path 1 — Auth: landing page → login → sign-in → dashboard
// ---------------------------------------------------------------------------

test("1. unauthenticated visitor sees the landing page and can sign in", async ({ browser }) => {
  // Fresh context with no cookies — must not inherit the project storageState
  const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await ctx.newPage();

  // Visiting the root without auth serves the public landing page at "/"
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/$/);

  // Its sign-in call to action is what leads to the login form
  await page.getByRole("link", { name: "Sign in" }).first().click();
  await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });

  // Preview deployments guarantee the credentials login, while Google OAuth
  // is optional and only renders when both Google env vars are configured.
  const previewLoginButton = page.getByRole("button", { name: "Internal Test Login" });
  await expect(previewLoginButton).toBeVisible({ timeout: 60_000 });

  // Sign in via the preview credentials provider.
  // Works for both password-gated and button-only preview mode.
  const passwordInput = page
    .locator("form")
    .filter({ has: previewLoginButton })
    .locator('input[name="password"]');
  if (await passwordInput.count()) {
    await passwordInput.fill(process.env.E2E_PASSWORD ?? "e2e-smoke-test");
  }
  await previewLoginButton.click();

  // After sign-in the user should land on the dashboard (root path)
  await page.waitForURL((url) => !url.pathname.includes("login"), {
    timeout: 30_000,
  });
  await expect(page).not.toHaveURL(/\/login/);

  await ctx.close();
});

// ---------------------------------------------------------------------------
// Path 2 — Create account → add holding → holding appears
// ---------------------------------------------------------------------------

test("2. create an account, add a holding manually, and see it in the list", async ({ page }) => {
  await page.goto("/accounts");

  // ── Create account ──────────────────────────────────────────────────────
  // A fresh account page shows both the page action and the onboarding action.
  // Either opens the same dialog; choose the stable page action in DOM order.
  const addAccountButton = page.getByRole("button", { name: /^add account$/i }).first();
  await expect(addAccountButton).toBeVisible({ timeout: 15_000 });
  await addAccountButton.click();

  // Dialog must be visible
  await expect(page.getByRole("dialog")).toBeVisible();

  const accountName = `E2E Brokerage ${Date.now()}`;
  await page.fill('input[placeholder="e.g. Chase Checking"]', accountName);

  // Change category to Brokerage so we can add stock holdings to it
  await page
    .getByRole("combobox")
    .filter({ hasText: /bank|brokerage/i })
    .first()
    .click();
  await page.getByRole("option", { name: "Brokerage" }).click();

  await page.getByRole("button", { name: "Create Account" }).click();

  // Wait for the create dialog to close — signals the POST returned successfully.
  await expect(page.getByRole("dialog")).not.toBeVisible({ timeout: 10_000 });

  // Account should appear in the list. Target the table <td> via CSS selector (not ARIA role)
  // so it matches even when the desktop table is display:none on mobile viewports.
  // Mobile cards use <p>, never <td>, so there is always exactly one match.
  //
  // The POST handler calls revalidateTag(`accounts:${userId}`, "max") which uses
  // stale-while-revalidate semantics in Next.js 16, so the initial router.refresh()
  // after submission may still return cached (stale) data. Reload until the cache
  // settles and the new account is visible.
  const newAccountCell = page.locator("td", { hasText: accountName });
  await expect(async () => {
    if ((await newAccountCell.count()) === 0) {
      await page.reload();
    }
    await expect(newAccountCell).toBeAttached();
  }).toPass({ timeout: 20_000, intervals: [1500, 2000, 2000] });
  const accountsRes = await page.request.get("/api/accounts");
  expect(accountsRes.ok()).toBeTruthy();
  const accountsBody = await accountsRes.json();
  const createdAccount = accountsBody.data.find(
    (account: { id: string; name: string }) => account.name === accountName,
  ) as { id: string; name: string } | undefined;
  expect(createdAccount).toBeTruthy();
  const createdAccountId = createdAccount!.id;

  // ── Add holding ─────────────────────────────────────────────────────────
  // Toolbar button was renamed "Add Item" → "Add Holding" in #377.
  await page.getByRole("button", { name: "Add Holding" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();

  // Skip the search step and enter the ticker manually
  await page.getByRole("button", { name: "Enter manually" }).click();

  const symbol = `TSTT${Date.now().toString().slice(-4)}`; // unique-ish symbol
  // Fill name BEFORE symbol: the name input is inside {!symbol && ...} in the component
  // and disappears as soon as the symbol field has a value.
  await page.fill('input[placeholder="e.g. Apple Inc."]', "E2E Test Corp");
  await page.fill('input[placeholder="e.g. AAPL"]', symbol);
  await page.fill('input[placeholder="e.g. 100"]', "5");

  // exact: true to avoid matching the Next.js dev toolbar button ("Open Next.js Dev Tools")
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // Account-selection step: choose the account we just created
  // If it's the only matching account it is pre-selected; otherwise pick it.
  const dialogCombobox = page.getByRole("dialog").getByRole("combobox");
  if ((await dialogCombobox.count()) > 0) {
    await dialogCombobox.first().click();
    await page.getByRole("option", { name: accountName }).click();
  }

  // Scope to the dialog: the toolbar "Add Holding" trigger is still in the
  // accessibility tree behind the overlay.
  await page.getByRole("dialog").getByRole("button", { name: "Add Holding" }).click();

  // Verify persistence via API to avoid UI cache timing flakiness.
  await expect(async () => {
    const holdingsRes = await page.request.get(`/api/accounts/${createdAccountId}/holdings`);
    expect(holdingsRes.ok()).toBeTruthy();
    const holdingsBody = await holdingsRes.json();
    const hasCreatedHolding = holdingsBody.data.some(
      (holding: { symbol: string }) => holding.symbol === symbol,
    );
    expect(hasCreatedHolding).toBeTruthy();
  }).toPass({ timeout: 20_000, intervals: [1500, 2000, 2000] });

  // Wait for the "Add Holding" dialog to fully close before hovering
  await expect(page.getByRole("dialog")).not.toBeVisible({ timeout: 10_000 });

  // ── Cleanup: delete the test account ────────────────────────────────────
  const deleteRes = await page.request.delete("/api/accounts", {
    data: { ids: [createdAccountId] },
  });
  expect(deleteRes.ok()).toBeTruthy();
});

// ---------------------------------------------------------------------------
// Path 3 — Dashboard: net-worth card + trend chart visible
// ---------------------------------------------------------------------------

test("3. dashboard renders the net-worth card and trend chart section", async ({
  page,
  isMobile,
}) => {
  const accountRes = await page.request.post("/api/accounts", {
    data: {
      name: `E2E Dashboard ${Date.now()}`,
      type: "ASSET",
      category: "BANK",
      currency: "USD",
      cashBalance: 1_000,
    },
  });
  expect(accountRes.ok()).toBeTruthy();
  const accountBody = (await accountRes.json()) as { data: { id: string } };

  try {
    await page.goto("/");

    const netWorthCard = page.getByTestId("net-worth-card");
    await expect(netWorthCard).toBeVisible({ timeout: 15_000 });
    await expect(netWorthCard.getByText(/net worth/i).first()).toBeVisible();

    await expect(
      page
        .getByRole("main")
        .getByText(/net worth trend/i)
        .first(),
    ).toBeVisible({ timeout: 15_000 });

    await expect(netWorthCard).not.toContainText("***");
    // The total rolls in (from zero on desktop) and every digit settles on its real value.
    const total = netWorthCard.locator("[title]").first();
    await expect
      .poll(() =>
        total.evaluate((element) => {
          const digits = [...element.querySelectorAll<HTMLElement>(".rolling-digit")];
          return (
            digits.length > 0 &&
            digits.every((d) => d.style.getPropertyValue("--d") === d.textContent)
          );
        }),
      )
      .toBe(true);
    const cards = netWorthCard.locator("[data-slot=card-content]");
    await expect(
      cards.nth(1).getByText(isMobile ? "Assets" : "Total Assets", { exact: true }),
    ).toBeVisible();
    const heights = () => cards.evaluateAll((nodes) => nodes.map((node) => node.clientHeight));
    const visibleHeights = await heights();
    expect(visibleHeights).toHaveLength(3);
    const [net, assets, debts] = await cards.evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().toJSON()),
    );
    const composition = netWorthCard.getByTestId("balance-composition");
    await expect(netWorthCard).toHaveAttribute("data-slot", "card");
    await expect(netWorthCard.locator("[data-slot=card]")).toHaveCount(0);
    expect(assets.left).toBeGreaterThan(net.right);
    expect(debts.left).toBe(assets.left);
    expect(debts.top).toBeGreaterThan(assets.bottom);
    await expect(composition).toBeVisible();
    await expect(composition.locator("dd")).toHaveCount(2);
    if (isMobile) {
      await expect(page.getByTestId("dashboard-highlight")).toBeHidden();
      expect(debts.top - assets.bottom).toBeCloseTo(24);
      const totals = netWorthCard
        .locator(":scope > div")
        .filter({ has: page.locator("[data-slot=card-content]") })
        .last();
      await expect(totals).toHaveCSS("border-left-width", "0px");
      await expect(cards.nth(2)).toHaveCSS("border-top-width", "0px");
      await expect(
        netWorthCard.locator("details, summary, button:not([data-testid=delta-trigger])"),
      ).toHaveCount(0);
      await expect(cards.first().locator(":scope > [title]").first()).toHaveCSS(
        "font-size",
        "28px",
      );
      await expect(cards.nth(1).getByText(/^\d+$/, { exact: true }).first()).toBeVisible();
      await expect(netWorthCard).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await page.locator("header").getByRole("button", { name: "Hide values" }).tap();
    } else {
      const highlight = page.getByTestId("dashboard-highlight");
      const changes = highlight.getByRole("heading", { name: "Net Worth Change" });
      await expect(highlight.locator("dt")).toHaveCount(4);
      await expect(changes).toBeVisible();
      const summary = await netWorthCard.boundingBox();
      const label = await changes.boundingBox();
      expect(label!.x).toBeGreaterThan(summary!.x + summary!.width);
      expect(label!.y).toBeGreaterThanOrEqual(summary!.y);
      expect(label!.y).toBeLessThan(summary!.y + summary!.height);
      const menu = highlight.getByRole("heading").getByRole("button");
      await expect(menu).toHaveAccessibleName("Net Worth Change");
      await expect(page.getByTitle("Choose top-right card")).toHaveCount(1);
      await menu.press("Enter");
      const options = page.getByRole("menuitemradio");
      await expect(options).toHaveCount(3);
      await expect(options.first()).toHaveAttribute("aria-checked", "true");
      await page.keyboard.press("Home");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await expect(menu).toHaveAccessibleName("Goal Progress");
      await expect(menu).toBeFocused();
      await expect(
        highlight.getByRole("link", { name: /View all|Projections/i }).first(),
      ).toBeVisible();
      const choose = async (name: string) => {
        await menu.click();
        await page.getByRole("menuitemradio", { name }).click();
        await expect(menu).toHaveAccessibleName(name);
      };
      await choose("Currency Exposure");
      await page.reload();
      await expect(highlight.getByRole("heading", { name: "Currency Exposure" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Currency Exposure" })).toHaveCount(1);
      await choose("Net Worth Change");
      await expect(changes).toBeVisible();
      await page.keyboard.press("Control+;");
      await expect(highlight).toContainText("***");
      await expect(highlight).not.toContainText("%");
    }
    await expect(netWorthCard).toContainText("***");
    await expect(netWorthCard.locator("[title]")).toHaveCount(0);
    await expect(netWorthCard).not.toContainText("%");
    expect(await heights()).toEqual(visibleHeights);
    await expect(composition.locator("[style*=width]")).toHaveCount(0);
  } finally {
    const deleteRes = await page.request.delete("/api/accounts", {
      data: { ids: [accountBody.data.id] },
    });
    expect(deleteRes.ok()).toBeTruthy();
  }
});
