import { describe, expect, it } from "vitest";
import { formatOptionLabel, formatOptionShort, parseOccSymbol } from "@/lib/options";

const yy = String((new Date().getUTCFullYear() + 1) % 100).padStart(2, "0");

describe("option labels keep the OCC strike's thousandths", () => {
  it.each([
    ["00012125", "12.125"],
    ["00016667", "16.667"],
    ["00001005", "1.005"],
    ["00002500", "2.5"],
    ["00010500", "10.5"],
    ["00150000", "150"],
  ])("strike %s is shown as %s", (encoded, shown) => {
    const parsed = parseOccSymbol(`XYZ${yy}0117C${encoded}`);
    expect(formatOptionLabel(parsed)).toBe(`XYZ Jan 17 '${yy} $${shown} Call`);
    expect(formatOptionShort(parsed)).toBe(`XYZ ${shown}C 1/17/${yy}`);
  });
});
