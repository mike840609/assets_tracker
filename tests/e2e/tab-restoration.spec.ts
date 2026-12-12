import { expect, test } from "@playwright/test";

test("returns from a detail across tabs to the filtered list and keeps the dock usable", async ({
  page,
  request,
}, info) => {
  test.skip(info.project.name !== "Mobile Chrome", "Mobile-only navigation flow");
  test.setTimeout(60000);
  const res = await request.post("/api/accounts", {
    data: {
      name: "Tab test " + Date.now(),
      category: "BANK",
      currency: "USD",
      type: "ASSET",
      cashBalance: 0,
    },
  });
  expect(res.status()).toBe(201);
  const { id } = (await res.json()).data;
  try {
    await page.goto("/accounts?archived=1");
    const main = page.locator("main");
    const nav = page.locator("nav").filter({ has: page.getByRole("button", { name: "Accounts" }) });
    const link = main.locator(`a[href="/accounts/${id}"]:visible`).first();
    await expect(link).toBeVisible({ timeout: 15000 });
    // A fresh test user's single account would otherwise fit on screen.
    await page.addStyleTag({ content: "main > :last-child { min-height: 1800px; }" });
    await main.evaluate((m) => m.scrollTo({ top: 180, behavior: "instant" }));
    await link.evaluate((a) => (a as HTMLElement).click());
    await expect(page).toHaveURL(new RegExp("/accounts/" + id + "$"), { timeout: 15000 });
    await main.evaluate((m) => m.scrollTo({ top: 0, behavior: "instant" }));
    await nav.getByRole("button", { name: "History" }).click();
    await expect(page).toHaveURL(/\/history$/, { timeout: 15000 });
    await main.evaluate((m) => m.scrollTo({ top: 0, behavior: "instant" }));
    const tab = nav.getByRole("button", { name: "Accounts" });
    await tab.click();
    await expect(page).toHaveURL(/\/accounts\?archived=1$/, { timeout: 15000 });
    await expect.poll(() => main.evaluate((m) => m.scrollTop)).toBe(180);
    await expect(tab).toBeInViewport();
    await tab.click();
    await expect.poll(() => main.evaluate((m) => m.scrollTop)).toBe(0);
  } finally {
    await request.delete(`/api/accounts/${id}`, { maxRetries: 2 });
  }
});
