import { it, expect } from "vitest";
import { resumePolicy } from "@/lib/resume-policy";
it.each([
  [29999, "keep"],
  [30000, "check"],
  [300000, "check"],
  [300001, "refresh"],
] as const)("selects the foreground action after %i ms", (ms, action) =>
  expect(resumePolicy(ms)).toBe(action),
);
