import { describe, expect, it } from "vitest";
import { deltaDirection } from "@/lib/net-worth-delta";

describe("deltaDirection", () => {
  it("reads gains and losses that display as non-zero amounts", () => {
    expect(deltaDirection(1250)).toBe("up");
    expect(deltaDirection(-1250)).toBe("down");
  });

  it("treats a change that rounds to zero as flat, whatever its sign", () => {
    expect(deltaDirection(0)).toBe("flat");
    expect(deltaDirection(-0)).toBe("flat");
    expect(deltaDirection(0.49)).toBe("flat");
    expect(deltaDirection(-0.49)).toBe("flat");
  });

  it("matches half-away-from-zero display rounding at the boundary", () => {
    expect(deltaDirection(0.5)).toBe("up"); // displays as 1
    expect(deltaDirection(-0.5)).toBe("down"); // displays as -1
  });
});
