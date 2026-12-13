import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

describe("Goals panel integration", () => {
  it("keeps mobile selection inside the Goals Suspense architecture", () => {
    const page = fs.readFileSync(path.join(root, "src/app/(main)/goals/page.tsx"), "utf8");

    expect(page).toContain("tab?: string");
    expect(page).toContain("headers()");
    expect(page).toContain("isMobileUserAgent");
    expect(page).toContain("parseMobilePlanTab(tab)");
    expect(page).toContain("<Suspense fallback={<PanelSkeleton />}");
    expect(page).toContain("GoalsDeferredData");
    expect(page).toContain("getGoalsPanelData");
    expect(page).toContain('activeTab === "watchlist"');
    expect(page).toContain('activeTab === "projections"');
    expect(page).toContain("isMobile && tab !== undefined");
    expect(page).not.toContain("goalsDataP!");
  });
});
