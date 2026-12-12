import { it, expect } from "vitest";
import { resumePolicy, resumeQueue } from "@/lib/resume-policy";
it.each([
  [29999, "keep"],
  [30000, "check"],
  [300000, "check"],
  [300001, "refresh"],
] as const)("selects the foreground action after %i ms", (ms, action) =>
  expect(resumePolicy(ms)).toBe(action),
);

it("retains a long absence while offline or while another request is running", () => {
  const next = resumeQueue();
  expect(next(360000, false)).toBe("keep");
  expect(next(30000, true)).toBe("refresh");
  expect(next(0, true)).toBe("keep");
});
