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
  const currentPage = sidebar.locator('nav [aria-current="page"]');
  await expect(currentPage).toHaveAttribute("href", "/accounts");
  await expect(toggle).toHaveAttribute("aria-expanded", "true", { timeout: 20000 });
  expect((await toggle.boundingBox())!.y).toBeLessThan(80);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(sidebar).toHaveCSS("width", "72px");
  await expect(currentPage).toHaveAccessibleName("Accounts");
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

test("mobile dashboard moves quick actions into search and ignores desktop shortcuts", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "Mobile Chrome");
  await page.goto("/");
  const search = page.getByRole("button", { name: /Search accounts, holdings or actions/ });
  await expect(search).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole("button", { name: "Quick add" })).toHaveCount(0);
  await search.tap();
  const input = page.getByRole("combobox");
  await expect(input).toBeVisible({ timeout: 15000 });
  await input.fill("Add account");
  await expect(page.getByRole("option", { name: "Add account", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(input).toBeHidden();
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

test("desktop profile menu keeps privacy and settings accessible at both widths", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "chromium");
  await page.goto("/");
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const profile = page.getByRole("button", { name: "Profile menu" });
  await expect(profile).toBeVisible({ timeout: 20000 });
  await expect(page.locator("aside a[href='/settings']")).toHaveCount(0);
  await profile.click();
  const menu = page.getByRole("menu");
  const item = (name: RegExp) => page.getByRole("menuitem", { name });
  const separators = menu.getByRole("separator");
  await expect(separators).toHaveCount(3);
  await expect(menu.locator('[role="separator"] + [role="menuitem"]').nth(1)).toHaveText(
    "Settings",
  );
  await expect(item(/Changelog/)).toHaveAttribute("href", "/changelog");
  const github = item(/View source on GitHub/);
  await expect(github).toBeVisible();
  await expect(github).toHaveAttribute("href", "https://github.com/mike840609/assets_tracker");
  await expect(github).toHaveAttribute("target", "_blank");
  await expect(github).toHaveAttribute("rel", "noopener noreferrer");
  await expect(item(/Sign Out/)).toBeVisible();
  await item(/Hide values/).click();
  await profile.click();
  await expect(menu).not.toContainText("@");
  await expect(item(/Show values/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await page.keyboard.press("Control+;");
  await profile.click();
  await expect(item(/Hide values/)).toBeVisible();
  await expect(menu.getByRole("menuitemradio")).toHaveCount(3);
  for (const name of ["Light", "System", "Dark"]) {
    const option = menu.getByRole("menuitemradio", { name });
    await option.click();
    await expect(option).toHaveAttribute("aria-checked", "true");
    await expect(menu).toHaveCount(1);
  }
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(page.locator("aside").first()).toHaveCSS("width", "72px");
  await page.setViewportSize({ width: 1280, height: 600 });
  const history = page.locator("aside nav a[href='/history']");
  await expect(history).toBeInViewport({ ratio: 1 });
  await profile.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(history).toBeFocused();
  await expect(page.getByRole("tooltip")).toContainText("History");
  await profile.click();
  await expect(github).toBeVisible();
  await expect(menu.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await item(/Keyboard shortcuts/).click();
  await expect(page.getByRole("combobox")).toBeVisible();
  await page.keyboard.press("Escape");
  await profile.click();
  await item(/Settings/).click();
  await expect(page).toHaveURL(/\/settings$/, { timeout: 20000 });
});

test("desktop command palette finds an account by name and opens it", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium");
  await page.goto("/accounts", { waitUntil: "networkidle" });
  const link = page.locator('main a[href^="/accounts/"]').first();
  test.skip((await link.count()) === 0, "needs at least one account");
  const name = (await link.innerText()).split("\n")[0].trim();
  const href = (await link.getAttribute("href"))!;

  await page.goto("/", { waitUntil: "networkidle" }); // the shortcut listener attaches on hydration
  await page.keyboard.press("ControlOrMeta+k");
  const input = page.getByRole("combobox");
  await expect(input).toBeVisible({ timeout: 15000 });
  const result = page.getByRole("option").filter({ hasText: name });
  await expect(result).toHaveCount(0); // data rows wait for a query
  await input.fill(name);
  await expect(result.first()).toBeVisible();
  await result.first().click();
  await expect(page).toHaveURL(new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"));
});
