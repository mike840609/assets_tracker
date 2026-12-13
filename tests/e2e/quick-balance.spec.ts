import { test, expect } from "@playwright/test";

for (const category of ["BANK", "BROKERAGE"]) {
  test(`quick balance keeps ${category} private and opens once`, async ({ page, request }) => {
    const response = await request.post("/api/accounts", {
      data: {
        name: `E2E quick ${category} ${Date.now()}`,
        type: "ASSET",
        category,
        currency: "USD",
        cashBalance: 98765,
      },
    });
    expect(response.status()).toBe(201);
    const { id } = (await response.json()).data;
    try {
      await page.addInitScript(() => localStorage.setItem("asset-tracker:v1:privacy-mode", "true"));
      await page.goto(`/accounts/${id}?quick=balance&other=1`);
      await expect(page.getByPlaceholder("Enter new balance")).toBeVisible({ timeout: 15000 });
      await expect(page).toHaveURL(/\?other=1$/);
      await page.reload();
      await expect(page.getByRole("button", { name: /\*\*\*.*Edit/ }).first()).toBeVisible();
      await expect(page.getByPlaceholder("Enter new balance")).toHaveCount(0);
    } finally {
      await request.delete(`/api/accounts/${id}`, { maxRetries: 2 });
    }
  });
}
