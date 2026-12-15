import { expect, test } from "@playwright/test";
import {
  authenticateAnalysisFixture,
  cleanupAnalysisFixture,
  hasAnalysisFixtureDatabase,
  seedAnalysisFixture,
} from "./analysis-fixture";

test("private projection amounts stay out of the inputs without losing edits", async ({
  page,
}, info) => {
  test.skip(!hasAnalysisFixtureDatabase());
  const fixture = await seedAnalysisFixture(
    `e2e-private-${info.project.name.replaceAll(" ", "-").toLowerCase()}@preview.local`,
  );
  try {
    await authenticateAnalysisFixture(page.context(), fixture);
    await page.goto("/projections");
    const savings = page.getByRole("textbox", { name: "Annual Savings" });
    const expenses = page.getByRole("textbox", { name: "Annual Expenses" });
    const toggle = async (show: boolean) => {
      if (info.project.name === "Mobile Chrome") {
        await page
          .locator("header")
          .getByRole("button", { name: show ? "Show values" : "Hide values" })
          .click();
      } else await page.keyboard.press("Control+;");
    };
    await expect(savings).toBeEditable();
    await toggle(false);
    for (const field of [savings, expenses]) {
      await expect(field).toHaveValue("");
      await expect(field).not.toBeEditable();
    }
    await toggle(true);
    await expect(savings).toBeEditable();
    await savings.fill("1234");
    await expenses.fill("4321");
    await expenses.blur();
    await toggle(false);
    await expect(savings).toHaveValue("");
    await expect(expenses).toHaveValue("");
    await toggle(true);
    await expect(savings).toHaveValue("1,234");
    await expect(expenses).toHaveValue("4,321");
  } finally {
    await cleanupAnalysisFixture(fixture);
  }
});
