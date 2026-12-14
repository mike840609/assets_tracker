import { expect, test } from "@playwright/test";

test("old calendar links open the watchlist and upcoming events expand in place", async ({
  page,
}) => {
  const events = ["AAPL", "MSFT", "NVDA", "GOOG"].map((symbol, i) => ({
    symbol,
    date: "2027-01-0" + (i + 1),
    kind: i === 0 ? "dividend" : "earnings",
    session: "AMC",
    isEstimate: false,
  }));
  await page.route("**/api/portfolio-events", (route) => route.fulfill({ json: { data: events } }));
  await page.goto("/calendar");
  await expect(page).toHaveURL(/\/(stocks|goals)$/);
  await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeVisible();
  await expect(page.getByText("Dividend payment expected")).toBeVisible();
  await expect(page.getByRole("link", { name: "Calendar" })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Calendar" })).toHaveCount(0);
  await page.getByRole("button", { name: "Show all 4 events" }).click();
  await expect(page.getByRole("button", { name: "Show less", exact: true })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});

test("the dashboard stays quiet without dates and the watchlist can retry an outage", async ({
  page,
  isMobile,
}) => {
  // On phones the dashboard requests events as the portfolio approaches the screen.
  const reachPortfolio = async () => {
    if (!isMobile) return;
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
    await main.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
  };
  let available = false;
  await page.route("**/api/portfolio-events", (route) =>
    available
      ? route.fulfill({
          json: { data: [{ kind: "dividend", symbol: "MSFT", date: "2027-01-10" }] },
        })
      : route.fulfill({ status: 503, json: { error: { message: "unavailable" } } }),
  );
  await page.goto("/stocks");
  const retry = page.getByRole("button", { name: "Try again", exact: true });
  await expect(retry).toBeVisible();
  available = true;
  await retry.click();
  const heading = page.getByRole("heading", { name: "Upcoming events" });
  await expect(heading).toBeVisible();
  await page.goto("/");
  await reachPortfolio();
  await expect(heading).toBeVisible();
  await page.route("**/api/portfolio-events", (route) => route.fulfill({ json: { data: [] } }));
  const ready = page.waitForResponse("**/api/portfolio-events");
  await page.reload();
  await reachPortfolio();
  await ready;
  await expect(heading).toHaveCount(0);
});

test("timeline groups events by date and adapts to the space available", async ({
  page,
  isMobile,
}) => {
  const data = [
    { date: "2027-01-04", kind: "earnings", symbol: "NVDA", session: "BMO", isEstimate: true },
    { date: "2027-01-04", kind: "dividend", symbol: "MSFT" },
    ...["AAPL", "AMD", "GOOG", "CSCO"].map((symbol, i) => ({
      symbol,
      date: "2027-01-0" + (i + 5),
      kind: "dividend",
    })),
  ];
  await page.route("**/api/portfolio-events", (route) => route.fulfill({ json: { data } }));
  await page.goto("/stocks");
  const days = page.getByRole("list", { name: "Upcoming events" }).locator(":scope > li");
  await expect(days).toHaveCount(3);
  await expect(days.first().locator("time")).toHaveAttribute("datetime", "2027-01-04");
  await expect(days.first().getByRole("listitem")).toHaveCount(2);
  await expect(days.first()).toContainText("NVDA");
  await expect(days.first()).toContainText("MSFT");
  await expect(days.first()).toContainText("Before open · Estimate");
  const direction = () =>
    days.evaluateAll((nodes) => {
      const [first, second] = nodes.map((node) => node.getBoundingClientRect());
      return second.top > first.top ? "vertical" : "horizontal";
    });
  await expect.poll(direction).toBe(isMobile ? "vertical" : "horizontal");
  await page.getByRole("button", { name: "Show all 6 events" }).click();
  await expect(days).toHaveCount(5);
  await expect(days.last()).toContainText("CSCO");
  await expect.poll(direction).toBe("vertical");
  await page.getByRole("button", { name: "Show less", exact: true }).click();
  await expect(days).toHaveCount(3);
});
