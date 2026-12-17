import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { iosStartupImages } from "@/lib/ios-startup";

describe("iPhone portrait startup images", () => {
  it("matches each screen to a light and dark asset with the exact pixel dimensions", () => {
    const media = new Set<string>();
    for (const { width, height, scale, theme, url, media: query } of iosStartupImages) {
      expect(media.has(query)).toBe(false);
      media.add(query);
      expect(query).toContain(`(device-width: ${width / scale}px)`);
      expect(query).toContain(`(device-height: ${height / scale}px)`);
      expect(query).toContain(`(-webkit-device-pixel-ratio: ${scale})`);
      expect(query).toContain("(orientation: portrait)");
      expect(query).toContain(`(prefers-color-scheme: ${theme})`);
      const png = readFileSync(`public${url}`);
      expect(png.toString("hex", 0, 8)).toBe("89504e470d0a1a0a");
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width, height]);
    }
    expect(media.size).toBeGreaterThan(0);
    for (const query of media) {
      expect(
        media.has(query.replace(/(dark|light)/, (mode) => (mode === "dark" ? "light" : "dark"))),
      ).toBe(true);
    }
  });
});
