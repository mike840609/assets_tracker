import { test, expect } from "@playwright/test";

test("desktop sidebar persists and quick add works repeatedly on the current page", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "chromium");
  await page.goto("/accounts");
  const sidebar = page
    .locator("aside")
    .filter({ has: page.getByRole("button", { name: "Quick add" }) });
  const toggle = sidebar.getByRole("button", { name: /^(Collapse|Expand) sidebar$/ });
  await expect(toggle).toHaveAttribute("aria-expanded", "true", { timeout: 20000 });
  expect((await toggle.boundingBox())!.y).toBeLessThan(80);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(sidebar).toHaveCSS("width", "72px");
  const logo = toggle.locator("svg").first();
  const panel = toggle.locator("svg").last();
  await expect(logo).toHaveCSS("opacity", "1");
  await expect(panel).toHaveCSS("opacity", "0");
  await toggle.hover();
  await expect(logo).toHaveCSS("opacity", "0");
  await expect(panel).toHaveCSS("opacity", "1");
  await page.mouse.move(400, 200);
  await expect(logo).toHaveCSS("opacity", "1");
  await sidebar.getByRole("button", { name: "Quick add" }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(toggle).toBeFocused();
  await expect(panel).toHaveCSS("opacity", "1");
  for (const key of ["Control+b", "Meta+b"]) {
    await sidebar.getByRole("button", { name: "Quick add" }).click();
    await page.getByRole("menuitem", { name: "Add account", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 15000 });
    await expect(page).toHaveURL(/\/accounts$/);
    await dialog.locator("input").first().focus();
    await page.keyboard.press(key);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", key === "Control+b" ? "false" : "true");
    await page.keyboard.press(key);
    await expect(toggle).toHaveAttribute("aria-expanded", key === "Control+b" ? "true" : "false");
  }
});

test("mobile dashboard keeps a single quick add button and ignores desktop shortcuts", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "Mobile Chrome");
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Quick add" })).toBeVisible({ timeout: 20000 });
  await page.keyboard.press("Control+b");
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.getByRole("button", { name: "Collapse sidebar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Quick add" })).toHaveCount(1);
  const collapse = page.getByRole("button", { name: "Collapse sidebar" });
  await collapse.tap();
  const expand = page.getByRole("button", { name: "Expand sidebar" });
  await expect(expand.locator("svg").first()).toHaveCSS("opacity", "1");
  await expand.tap();
  await expect(collapse).toBeVisible();
});
