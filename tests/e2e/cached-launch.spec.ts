import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  authenticateAnalysisFixture,
  cleanupAnalysisFixture,
  hasAnalysisFixtureDatabase,
  seedAnalysisFixture,
} from "./analysis-fixture";

// Global config blocks service workers to keep page.route() mocks working.
test.use({ serviceWorkers: "allow" });

/** True once a service worker controls the page; the dev server serves none. */
function workerControls(page: Page) {
  return page
    .waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 15000 })
    .then(
      () => true,
      () => false,
    );
}

/** True once every digit strip shows the digit its text holds. */
function stripsSettled(total: Locator) {
  return total.evaluate((element) => {
    const digits = [...element.querySelectorAll<HTMLElement>(".rolling-digit")];
    return (
      digits.length > 0 && digits.every((d) => d.style.getPropertyValue("--d") === d.textContent)
    );
  });
}

function isCached(page: Page, path: string) {
  return page.evaluate(
    async (url) => Boolean(await (await caches.open("astt-nav-v3")).match(url)),
    path,
  );
}

/**
 * Launches the app on `path` (a plain navigation, not a reload) and waits for the
 * in-place refresh behind the cached copy: only a cached launch makes the page
 * re-request its own route as RSC outside a prefetch.
 */
async function relaunchFromCache(page: Page, path: string) {
  const pathname = new URL(path, "https://astt.invalid").pathname;
  const refresh = page.waitForRequest(
    (request) =>
      new URL(request.url()).pathname === pathname &&
      request.headers()["rsc"] === "1" &&
      !request.headers()["next-router-prefetch"],
    { timeout: 15000 },
  );
  await page.goto("about:blank");
  await page.goto(path);
  await (await refresh).response();
}

test("a relaunch shows the last copy at once, then refreshes it in place", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "Mobile Chrome" || !hasAnalysisFixtureDatabase());
  test.slow();
  const fixture = await seedAnalysisFixture("e2e-cached-launch@preview.local");
  try {
    await authenticateAnalysisFixture(page.context(), fixture);
    // Record the first total each load paints, before any refresh can replace it.
    await page.addInitScript(() => {
      const watch = () => {
        const total = document.querySelector<HTMLElement>('[data-testid="net-worth-card"] [title]');
        if (total) (window as Window & { firstTotal?: string }).firstTotal = total.title;
        else if (performance.now() < 15000) requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
      // Remember whether the sync bar and the rolled total's highlight ever showed.
      const seen = window as Window & { sawSync?: boolean; sawFlash?: boolean };
      new MutationObserver(() => {
        if (document.querySelector(".launch-sync-bar[data-syncing]")) seen.sawSync = true;
        if (document.querySelector(".rolling-number[data-updated]")) seen.sawFlash = true;
      }).observe(document, {
        subtree: true,
        attributes: true,
        attributeFilter: ["data-syncing", "data-updated"],
      });
    });

    await page.goto("/");
    // The dev server serves no service worker; skip rather than assert something else.
    test.skip(!(await workerControls(page)), "no service worker controlling the page (dev build)");

    // The first visit installed the worker; this one goes through it and is cached.
    await page.reload();
    await expect.poll(() => isCached(page, "/")).toBe(true);
    const total = page.getByTestId("net-worth-card").locator("[title]").first();
    const before = await total.getAttribute("title");
    expect(before).toBeTruthy();
    const firstTotal = () =>
      page.evaluate(() => (window as Window & { firstTotal?: string }).firstTotal);

    // The balance changes elsewhere (another device) while the app is closed.
    const accounts = await page.request.get("/api/accounts");
    const { data } = (await accounts.json()) as {
      data: { id: string; name: string; cashBalance: string }[];
    };
    const checking = data.find((account) => account.name.endsWith(" Checking"))!;
    const addCash = async (amount: number) => {
      const patched = await page.request.patch(`/api/accounts/${checking.id}`, {
        data: { cashBalance: Number(checking.cashBalance) + amount },
      });
      expect(patched.ok()).toBeTruthy();
    };
    await addCash(1000);

    // Launching the app is a plain navigation into the page, not a reload.
    await page.goto("about:blank");
    await page.goto("/");

    // The cached copy painted first, so the old total showed without waiting...
    await expect.poll(firstTotal).toBe(before);
    // ...and the background refresh replaced it without another navigation.
    await expect(total).not.toHaveAttribute("title", before!, { timeout: 15000 });
    const launched = await total.getAttribute("title");
    // The launch showed the sync bar, and the total rolled to the new value with a brief highlight.
    const seen = (key: "sawSync" | "sawFlash") =>
      page.evaluate((name) => Boolean((window as unknown as Record<string, unknown>)[name]), key);
    await expect.poll(() => seen("sawSync")).toBe(true);
    await expect.poll(() => seen("sawFlash")).toBe(true);
    await expect(page.locator(".launch-sync-bar[data-syncing]")).toHaveCount(0);
    await expect(page.locator(".rolling-number[data-updated]")).toHaveCount(0, { timeout: 3000 });
    expect(await stripsSettled(total)).toBe(true);

    // A reload is the user asking for the network: no cached copy first.
    await addCash(2000);
    await page.reload();
    await expect.poll(firstTotal).toBeTruthy();
    expect(await firstTotal()).not.toBe(launched);
  } finally {
    await cleanupAnalysisFixture(fixture);
  }
});

test("an in-place refresh never leaves a form holding the cached values", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "Mobile Chrome" || !hasAnalysisFixtureDatabase());
  test.slow();
  const fixture = await seedAnalysisFixture("e2e-cached-forms@preview.local");
  try {
    await authenticateAnalysisFixture(page.context(), fixture);
    await page.goto("/");
    test.skip(!(await workerControls(page)), "no service worker controlling the page (dev build)");

    const { data: accounts } = (await (await page.request.get("/api/accounts")).json()) as {
      data: { id: string; name: string }[];
    };
    const account = accounts[0];
    const created = await page.request.post("/api/goals", {
      data: { name: "House", targetAmount: 1000000, targetCurrency: "USD", scope: "NET_WORTH" },
    });
    expect(created.ok()).toBeTruthy();
    const { data: goal } = (await created.json()) as { data: { id: string } };
    const { data: settings } = (await (await page.request.get("/api/settings")).json()) as {
      data: { baseCurrency: string };
    };

    const settingsPath = "/settings";
    const accountPath = `/accounts/${account.id}`;
    const goalsPath = "/goals?tab=goals";
    for (const path of [settingsPath, accountPath, goalsPath]) {
      await page.goto(path);
      await expect.poll(() => isCached(page, path)).toBe(true);
    }

    // Another device changes each of them while the app is closed.
    const currency = settings.baseCurrency === "JPY" ? "EUR" : "JPY";
    const accountName = `${account.name} renamed`;
    for (const [url, data] of [
      ["/api/settings", { baseCurrency: currency }],
      [`/api/accounts/${account.id}`, { name: accountName }],
      [`/api/goals/${goal.id}`, { name: "Beach house" }],
    ] as const) {
      expect((await page.request.patch(url, { data })).ok()).toBeTruthy();
    }

    // Saving right after the refresh must not write the cached values back.
    await relaunchFromCache(page, settingsPath);
    const preferences = page.getByRole("region", { name: "Currency & language" });
    await expect(preferences.locator('button[aria-haspopup="dialog"]').first()).toContainText(
      currency,
    );
    await expect(preferences.getByRole("button", { name: "Save changes" })).toBeDisabled();

    await relaunchFromCache(page, accountPath);
    const heading = page.getByRole("button", { name: "Edit account name" });
    await expect(heading).toContainText(accountName);
    await heading.click();
    await expect(page.getByRole("main").getByRole("textbox")).toHaveValue(accountName);

    await relaunchFromCache(page, goalsPath);
    const edit = page.getByRole("button", { name: "Edit Beach house" });
    await expect(edit).toBeVisible();
    await edit.click();
    await expect(page.locator("#goal-name")).toHaveValue("Beach house");
  } finally {
    await cleanupAnalysisFixture(fixture);
  }
});
