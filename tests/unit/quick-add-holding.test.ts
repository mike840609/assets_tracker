import { describe, expect, it } from "vitest";
import { parseQuickAddUnitPrice } from "@/lib/amount-input";

describe("parseQuickAddUnitPrice", () => {
  it("treats an empty input as omitted", () => {
    expect(parseQuickAddUnitPrice("")).toEqual({ value: undefined });
    expect(parseQuickAddUnitPrice("   ")).toEqual({ value: undefined });
  });

  it("parses a positive masked amount", () => {
    expect(parseQuickAddUnitPrice("1,234.5")).toEqual({ value: 1234.5 });
  });

  it("rejects zero, negative, and invalid values", () => {
    expect(parseQuickAddUnitPrice("0")).toEqual({ error: "invalid" });
    expect(parseQuickAddUnitPrice("-1")).toEqual({ error: "invalid" });
    expect(parseQuickAddUnitPrice("abc")).toEqual({ error: "invalid" });
  });
});
