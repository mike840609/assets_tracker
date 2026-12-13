import { test, expect } from "@playwright/test";

test("appearance applies independently of pending currency and language settings", async ({
  page,
}) => {
  await page.goto("/settings");
  const appearance = page.getByRole("region", { name: "Appearance & display" });
  const preferences = page.getByRole("region", { name: "Currency & language" });
  const save = preferences.getByRole("button", { name: "Save changes" });
  await expect(appearance).toContainText("Applies immediately");
  await expect(appearance.getByRole("button", { name: "Save changes" })).toHaveCount(0);
  for (const name of ["Dark", "Ocean", "Compact"]) {
    const button = appearance.getByRole("button", { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(save).toBeDisabled();
  }
  await page.reload();
  await expect(appearance.getByRole("button", { name: "Compact" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator("#language-select").click();
  await page.getByRole("option", { name: "繁體中文" }).click();
  await expect(save).toBeEnabled();
  await appearance.getByRole("button", { name: "Light", exact: true }).click();
  await expect(preferences.getByRole("status")).toContainText("Save to apply");
  await page.route("**/api/settings", (route) => route.fulfill({ status: 500, json: {} }));
  const request = page.waitForRequest(
    (req) => req.method() === "PATCH" && req.url().endsWith("/api/settings"),
  );
  await save.click();
  expect((await request).postDataJSON()).toEqual({ locale: "zh-TW" });
  await expect(page.getByText("Failed to update settings")).toBeVisible();
  await expect(page.locator("#language-select [data-slot=select-value]")).toHaveText("繁體中文");
  await expect(save).toBeEnabled();
});

test("privacy masks the Settings profile and backup actions are grouped", async ({ page }) => {
  await page.goto("/settings");
  const main = page.getByRole("main");
  const name = main.getByText("E2E Test User", { exact: true });
  await expect(name).toBeVisible();
  await main.getByRole("button", { name: "Hide balances" }).click();
  await expect(name).toHaveCount(0);
  await expect(main.getByText(/@/)).toHaveCount(0);
  await main.getByRole("button", { name: "Show balances" }).click();
  await expect(name).toBeVisible();
  const backup = main.getByRole("region", { name: "Backup & restore" });
  await expect(backup.getByRole("button", { name: "Export backup" })).toBeVisible();
  await expect(backup.locator('input[type="file"]')).toHaveCount(1);
});

test("settings stack independently on desktop and retain their single-column order on mobile", async ({
  page,
  isMobile,
}) => {
  await page.goto("/settings");
  const sections = page
    .locator("main section")
    .filter({ has: page.getByRole("heading", { level: 3 }) });
  await expect(sections).toHaveCount(7);
  await page.evaluate(() => document.fonts.ready);
  const boxes = await sections.evaluateAll((nodes) =>
    nodes.map((node) => {
      const { left, right, top, bottom } = node.getBoundingClientRect();
      return { title: node.querySelector("h3")?.textContent, left, right, top, bottom };
    }),
  );
  const expectStack = (items: typeof boxes, titles: string[], gap: number) => {
    const stack = [...items].sort((a, b) => a.top - b.top);
    expect(stack.map((item) => item.title)).toEqual(titles);
    for (let i = 1; i < stack.length; i++) {
      expect(stack[i].left).toBe(stack[0].left);
      expect(stack[i].top - stack[i - 1].bottom).toBeCloseTo(gap);
    }
  };
  const left = ["Appearance & display", "Privacy & Security", "About"];
  const right = [
    "Currency & language",
    "Synchronization",
    "Backup & restore",
    "Add to Home Screen",
  ];
  if (isMobile) {
    expectStack(boxes, [left[0], right[0], left[1], right[1], right[2], left[2], right[3]], 32);
  } else {
    const first = boxes.filter((box) => box.left === boxes[0].left);
    const second = boxes.filter((box) => box.left !== boxes[0].left);
    expectStack(first, left, 24);
    expectStack(second, right, 24);
    expect(second[0].left - first[0].right).toBeCloseTo(32);
  }
});
