import { expect, it } from "vitest";
import { tabDestination } from "@/components/layout/use-mobile-tabs";
import { GET } from "@/app/api/light-manifest/route";
it("restores only routes owned by this tab", () => {
  expect(tabDestination("/goals", "/goals?tab=stocks&q=ABC")).toBe("/goals?tab=stocks&q=ABC");
  expect(tabDestination("/accounts", "/accounts/123")).toBe("/accounts/123");
  expect(tabDestination("/", "/settings")).toBe("/");
  expect(tabDestination("/accounts", "/accounts-other")).toBe("/accounts");
});
it("keeps the same installed app identity for the light launch screen", async () => {
  expect(await GET().json()).toMatchObject({
    start_url: "/",
    theme_color: "#f9fafb",
    background_color: "#f9fafb",
  });
});
