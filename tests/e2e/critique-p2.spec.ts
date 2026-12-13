import { expect, test, type Locator } from "@playwright/test";

const minSide = (locator: Locator) =>
  locator.evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return Math.min(r.width, r.height);
    }),
  );

test.describe("critique P2: headings, touch targets, density", () => {
  test("each main route has one h1 and it is the page title, not the brand", async ({ page }) => {
    for (const [path, title] of [
      ["/", "Dashboard"],
      ["/accounts", "Accounts"],
      ["/analysis", "Analysis"],
    ] as const) {
      await page.goto(path);
      const h1 = page.locator("h1");
      await expect(h1).toHaveCount(1);
      await expect(h1).toHaveText(title);
    }
  });

  test("mobile dashboard range and unit toggles are at least 44px", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "Mobile Chrome", "Mobile-only sizing");
    await page.goto("/", { waitUntil: "networkidle" });
    const segments = page.locator('main [role="group"] > button');
    await expect(segments.first()).toBeVisible();
    for (const side of await minSide(segments)) expect(side).toBeGreaterThanOrEqual(44);
  });

  test("mobile accounts list leads, composition follows, row actions are 44px", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "Mobile Chrome", "Mobile-only layout");
    await page.goto("/accounts", { waitUntil: "networkidle" });
    const actions = page.getByRole("button", { name: /^Actions for / });
    await expect(actions.first()).toBeVisible();
    for (const side of await minSide(actions)) expect(side).toBeGreaterThanOrEqual(44);

    const composition = page.getByText("Portfolio Composition", { exact: true });
    const firstAction = (await actions.first().boundingBox())!;
    const compositionBox = (await composition.boundingBox())!;
    expect(firstAction.y).toBeLessThan(compositionBox.y);
  });

  test("analysis section nav jumps to Composition", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "Section nav is hidden below sm");
    await page.goto("/analysis", { waitUntil: "networkidle" });
    const nav = page.getByRole("navigation", { name: "Jump to section" });
    await nav.getByRole("link", { name: "Composition" }).click();
    await expect(page).toHaveURL(/#analysis-composition$/);
    await expect(page.getByRole("heading", { name: /^Composition/ })).toBeInViewport();
  });
});
