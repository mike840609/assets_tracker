import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CHART_SERIES_COLORS } from "@/lib/chart-palette";
import { ACCOUNT_HEATMAP_COLORS } from "@/lib/account-colors";

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);
const SCHEMAS = ["", "anthropic", "ocean", "violet", "amber", "rose"];

/** Declarations of every rule whose selector is exactly `selector`, merged in source order. */
function declarations(selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (sel.trim() !== selector) continue;
    for (const [, name, value] of body.matchAll(/(--[\w-]+):\s*([^;]+);/g))
      out[name] = value.trim();
  }
  return out;
}

/** Cascade for <html class="dark?" data-color-schema="x?">. */
function tokens(schema: string, dark: boolean) {
  const attr = schema ? `[data-color-schema="${schema}"]` : "";
  return {
    ...declarations(":root"),
    ...(dark ? declarations(".dark") : {}),
    ...(attr ? declarations(`:root${attr}`) : {}),
    ...(attr && dark ? declarations(`.dark${attr}`) : {}),
  };
}

function oklab(value: string) {
  const [L, C, h] = value
    .match(/oklch\(([^)]+)\)/)![1]
    .trim()
    .split(/\s+/)
    .map(Number);
  return [L, C * Math.cos((h * Math.PI) / 180), C * Math.sin((h * Math.PI) / 180)];
}

describe("chart series palette", () => {
  it("chart code reads the schema series tokens in order", () => {
    expect(CHART_SERIES_COLORS).toEqual(
      Array.from({ length: 9 }, (_, i) => `var(--series-${i + 1})`),
    );
  });

  it("account heatmap and accounts table share the series palette", () => {
    expect(ACCOUNT_HEATMAP_COLORS).toEqual(CHART_SERIES_COLORS);
  });

  it.each(SCHEMAS)(
    "schema '%s' maps series 1..9 onto every chart token once, accent first",
    (schema) => {
      const t = tokens(schema, false);
      const mapped = Array.from({ length: 9 }, (_, i) => t[`--series-${i + 1}`]);
      expect(mapped[0]).toBe("var(--chart-1)");
      expect([...mapped].sort()).toEqual(
        Array.from({ length: 9 }, (_, i) => `var(--chart-${i + 1})`).sort(),
      );
    },
  );

  it.each(
    SCHEMAS.flatMap(
      (s) =>
        [
          [s, false],
          [s, true],
        ] as const,
    ),
  )(
    "schema '%s' (dark=%s): adjacent series among the first five are clearly distinct",
    (schema, dark) => {
      const t = tokens(schema, dark);
      const color = (i: number) => {
        const ref = t[`--series-${i}`].match(/--chart-\d/)![0];
        return oklab(t[ref]);
      };
      for (let i = 1; i < 5; i++) {
        const [a, b] = [color(i), color(i + 1)];
        const deltaE = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 100;
        expect(deltaE, `series ${i}↔${i + 1}`).toBeGreaterThanOrEqual(15);
      }
    },
  );
});
