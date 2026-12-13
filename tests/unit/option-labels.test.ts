import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { formatOptionLabel, formatOptionShort, formatStrike, parseOccSymbol } from "@/lib/options";

// parseOccSymbol rejects expirations too far from "now", so pin the clock.
beforeAll(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-01T00:00:00Z"));
});
afterAll(() => {
  vi.useRealTimers();
});

describe("option labels keep the OCC strike's thousandths", () => {
  it.each([
    ["00000001", "0.001"],
    ["00000500", "0.5"],
    ["00001005", "1.005"],
    ["00002500", "2.5"],
    ["00010500", "10.5"],
    ["00012125", "12.125"],
    ["00016667", "16.667"],
    ["00150000", "150"],
    ["99999999", "99999.999"],
  ])("strike %s is shown as %s", (encoded, shown) => {
    const parsed = parseOccSymbol(`XYZ270117C${encoded}`);
    expect(formatOptionLabel(parsed)).toBe(`XYZ Jan 17 '27 $${shown} Call`);
    expect(formatOptionShort(parsed)).toBe(`XYZ ${shown}C 1/17/27`);
  });

  it("formats puts with the same strike precision", () => {
    const parsed = parseOccSymbol("XYZ270117P00016667");
    expect(formatOptionLabel(parsed)).toBe("XYZ Jan 17 '27 $16.667 Put");
    expect(formatOptionShort(parsed)).toBe("XYZ 16.667P 1/17/27");
  });
});

describe("formatStrike", () => {
  it.each([
    [150, "150"],
    [100, "100"],
    [16.667, "16.667"],
    [16.666999999999998, "16.667"],
    [2.5, "2.5"],
  ])("formats %s as %s", (strike, shown) => {
    expect(formatStrike(strike)).toBe(shown);
  });
});
