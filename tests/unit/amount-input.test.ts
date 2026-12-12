import { describe, it, expect } from "vitest";
import {
  maskAmountInput,
  parseAmountInput,
  formatAmountInput,
  formatHoldingAmountInput,
} from "@/lib/amount-input";

describe("maskAmountInput", () => {
  it("groups the integer part with thousands separators", () => {
    expect(maskAmountInput("1234")).toBe("1,234");
    expect(maskAmountInput("1234567")).toBe("1,234,567");
  });

  it("preserves an in-progress trailing decimal point", () => {
    expect(maskAmountInput("1234.")).toBe("1,234.");
    expect(maskAmountInput("1234.5")).toBe("1,234.5");
  });

  it("strips existing grouping commas before re-masking", () => {
    expect(maskAmountInput("1,234,567")).toBe("1,234,567");
  });

  it("returns an empty string for empty input", () => {
    expect(maskAmountInput("")).toBe("");
  });

  it("returns null for non-numeric input so the keystroke can be ignored", () => {
    expect(maskAmountInput("12a")).toBeNull();
    expect(maskAmountInput("abc")).toBeNull();
    expect(maskAmountInput("1.2.3")).toBeNull();
  });
});

describe("parseAmountInput", () => {
  it("strips commas and parses to a number", () => {
    expect(parseAmountInput("1,234.5")).toBe(1234.5);
    expect(parseAmountInput("1,000,000")).toBe(1000000);
  });

  it("returns NaN for blank or invalid input", () => {
    expect(parseAmountInput("")).toBeNaN();
    expect(parseAmountInput("abc")).toBeNaN();
  });
});

describe("formatAmountInput", () => {
  it("defaults to 2 fraction digits with thousands grouping", () => {
    expect(formatAmountInput(1234.5)).toBe("1,234.5");
    expect(formatAmountInput(1234.567)).toBe("1,234.57");
  });

  it("respects a custom maxFractionDigits", () => {
    expect(formatAmountInput(1.123456789, 6)).toBe("1.123457");
    expect(formatAmountInput(1.123456789, 8)).toBe("1.12345679");
  });

  it("formats integers with zero fraction digits", () => {
    expect(formatAmountInput(1234, 0)).toBe("1,234");
    expect(formatAmountInput(1234.9, 0)).toBe("1,235");
  });

  it("round-trips with parseAmountInput", () => {
    expect(parseAmountInput(formatAmountInput(1234567.89, 2))).toBe(1234567.89);
  });
});

describe("formatHoldingAmountInput", () => {
  // Holding quantities and unit prices are Decimal(28, 8). Every value the
  // database can hold must survive the input's format -> parse round trip,
  // or the edit dialog sends a rounded quantity back even when only the name
  // was changed.
  it.each([0.12345678, 0.00000001, 0.00001234, 1234.56789012, 2.5, 100])(
    "round-trips %s at the stored 8-decimal scale",
    (value) => {
      expect(parseAmountInput(formatHoldingAmountInput(value))).toBe(value);
    },
  );

  it("keeps grouping and drops trailing zeros", () => {
    expect(formatHoldingAmountInput(1234567.5)).toBe("1,234,567.5");
    expect(formatHoldingAmountInput(0.12345678)).toBe("0.12345678");
  });

  it("does not turn a sub-6-decimal quantity into zero", () => {
    expect(formatHoldingAmountInput(0.0000004)).toBe("0.0000004");
  });
});
