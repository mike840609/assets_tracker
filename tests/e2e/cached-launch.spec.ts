import { expect, test } from "@playwright/test";
import {
  authenticateAnalysisFixture,
  cleanupAnalysisFixture,
  hasAnalysisFixtureDatabase,
  seedAnalysisFixture,
} from "./analysis-fixture";

// Global config blocks service workers to keep page.route() mocks working.
test.use({ serviceWorkers: "allow" });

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
    });

    await page.goto("/");
    // The dev server serves no service worker; skip rather than assert something else.
    const controlled = await page
      .waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 15000 })
      .then(
        () => true,
        () => false,
      );
    test.skip(!controlled, "no service worker controlling the page (dev build)");

    // The first visit installed the worker; this one goes through it and is cached.
    await page.reload();
    await expect
      .poll(() =>
        page.evaluate(async () => Boolean(await (await caches.open("astt-nav-v3")).match("/"))),
      )
      .toBe(true);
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

    // A reload is the user asking for the network: no cached copy first.
    await addCash(2000);
    await page.reload();
    await expect.poll(firstTotal).toBeTruthy();
    expect(await firstTotal()).not.toBe(launched);
  } finally {
    await cleanupAnalysisFixture(fixture);
  }
});
