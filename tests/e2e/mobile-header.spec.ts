import { test, expect } from "@playwright/test";

test("mobile header keeps search and privacy while theme selection lives in Settings", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "Mobile Chrome");
  await page.goto("/");
  const header = page
    .locator("header")
    .filter({ has: page.getByRole("link", { name: "Settings" }) });
  await expect(header.getByRole("button", { name: /Search accounts/ })).toBeVisible({
    timeout: 20000,
  });
  await expect(header.getByRole("button")).toHaveCount(2);
  await header.getByRole("button", { name: "Hide values" }).tap();
  await header.getByRole("button", { name: "Show values" }).tap();
  await header.getByRole("link", { name: "Settings" }).tap();
  await expect(page).toHaveURL(/\/settings$/, { timeout: 20000 });
  const theme = (name: string) => page.getByRole("button", { name, exact: true });
  for (const name of ["Light", "System", "Dark"]) {
    await theme(name).tap();
    await expect(theme(name)).toHaveAttribute("aria-pressed", "true");
  }
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(theme("Dark")).toHaveAttribute("aria-pressed", "true", { timeout: 15000 });
});
