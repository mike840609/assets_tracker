import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RollingNumber } from "@/components/dashboard/rolling-number";

const render = (value: string, rollIn = false) =>
  renderToStaticMarkup(createElement(RollingNumber, { value, rollIn }));

/** The digit each strip is scrolled to, in order. */
const strips = (html: string) => [...html.matchAll(/--d:(\d)/g)].map((match) => match[1]);
const text = (html: string) => html.replace(/<[^>]+>/g, "");

describe("RollingNumber", () => {
  it("keeps the real value as its text, for copy, screen readers and tests", () => {
    expect(text(render("NT$1,284,530"))).toBe("NT$1,284,530");
    expect(text(render("$1.28M"))).toBe("$1.28M");
  });

  it("scrolls every digit's strip to that digit", () => {
    expect(strips(render("$1,284,530"))).toEqual(["1", "2", "8", "4", "5", "3", "0"]);
  });

  it("leaves separators, symbols and suffixes static", () => {
    const html = render("-$1.2M");

    expect(html.match(/class="rolling-digit"/g)).toHaveLength(2);
    expect(html).toContain("<span>-</span><span>$</span>");
    expect(html).toContain("<span>.</span>");
    expect(html).toContain("<span>M</span>");
  });

  it("starts every digit at zero when rolling in, without changing the text", () => {
    const html = render("$1,284,530", true);

    expect(strips(html)).toEqual(["0", "0", "0", "0", "0", "0", "0"]);
    expect(text(html)).toBe("$1,284,530");
  });

  it("moves only the digits that differ between two totals", () => {
    const before = strips(render("$1,284,530"));
    const after = strips(render("$1,286,120"));
    const moved = before.map((digit, index) => digit !== after[index]);

    expect(moved).toEqual([false, false, false, true, true, true, false]);
  });

  it("renders an empty value without digits", () => {
    expect(render("")).toBe('<span class="rolling-number"></span>');
  });
});
