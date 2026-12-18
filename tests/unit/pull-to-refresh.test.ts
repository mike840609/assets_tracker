import { describe, expect, it } from "vitest";
import {
  applyPullTransform,
  dampedPull,
  setPullProgress,
  THRESHOLD,
} from "@/components/layout/pull-to-refresh";

function createElement() {
  const props = new Map<string, string>();
  const style = {
    setProperty: (name: string, value: string) => props.set(name, value),
    getPropertyValue: (name: string) => props.get(name) ?? "",
  };
  return { style, dataset: {} } as unknown as HTMLElement;
}

const pull = (element: HTMLElement) => Number(element.style.getPropertyValue("--pull"));
const armed = (element: HTMLElement) => "armed" in element.dataset;

describe("dampedPull", () => {
  it("returns 0 for negative delta", () => {
    expect(dampedPull(-10)).toBe(0);
  });

  it("returns half delta when below max", () => {
    expect(dampedPull(100)).toBe(50);
  });

  it("caps at MAX_PULL", () => {
    expect(dampedPull(500)).toBe(120);
  });
});

describe("applyPullTransform", () => {
  it("resets elements when idle", () => {
    const mainElement = createElement();
    const indicatorElement = createElement();

    applyPullTransform(mainElement, indicatorElement, 0, false);

    expect(mainElement.style.transform).toBe("");
    expect(indicatorElement.style.opacity).toBe("0");
    expect(indicatorElement.style.transform).toBe("translate(-50%, 0px)");
  });

  it("applies drag offset and indicator progress", () => {
    const mainElement = createElement();
    const indicatorElement = createElement();

    applyPullTransform(mainElement, indicatorElement, 50, false);

    expect(mainElement.style.transform).toBe("translateY(50px)");
    expect(indicatorElement.style.opacity).toBe(String(50 / 70));
    expect(indicatorElement.style.transform).toBe("translate(-50%, 6px)");
  });

  it("clamps main transform and shows the refreshing pose", () => {
    const mainElement = createElement();
    const indicatorElement = createElement();

    applyPullTransform(mainElement, indicatorElement, 200, true);

    expect(mainElement.style.transform).toBe("translateY(52px)");
    expect(indicatorElement.style.opacity).toBe("1");
    expect(indicatorElement.style.transform).toBe("translate(-50%, 8px)");
  });
});

describe("pull progress on the indicator", () => {
  it("lights the ring in proportion to the threshold reached", () => {
    const indicator = createElement();

    setPullProgress(indicator, THRESHOLD / 2);

    expect(pull(indicator)).toBe(0.5);
    expect(armed(indicator)).toBe(false);
  });

  it("marks release-to-refresh once the pull reaches the threshold", () => {
    const indicator = createElement();

    setPullProgress(indicator, THRESHOLD);

    expect(pull(indicator)).toBe(1);
    expect(armed(indicator)).toBe(true);
  });

  it("never reports more than a full ring", () => {
    const indicator = createElement();

    setPullProgress(indicator, THRESHOLD * 3);

    expect(pull(indicator)).toBe(1);
    expect(armed(indicator)).toBe(true);
  });

  it("disarms when the finger moves back above the threshold", () => {
    const indicator = createElement();
    setPullProgress(indicator, THRESHOLD + 10);

    setPullProgress(indicator, THRESHOLD - 1);

    expect(armed(indicator)).toBe(false);
    expect(pull(indicator)).toBeCloseTo((THRESHOLD - 1) / THRESHOLD);
  });

  it("follows the drag through applyPullTransform and clears when idle", () => {
    const main = createElement();
    const indicator = createElement();

    applyPullTransform(main, indicator, 35, false);
    expect(pull(indicator)).toBe(0.5);
    applyPullTransform(main, indicator, THRESHOLD, false);
    expect(armed(indicator)).toBe(true);
    applyPullTransform(main, indicator, 0, false);

    expect(pull(indicator)).toBe(0);
    expect(armed(indicator)).toBe(false);
  });
});
