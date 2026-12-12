export function resumePolicy(elapsedMs: number) {
  if (elapsedMs < 30_000) return "keep";
  return elapsedMs > 300_000 ? "refresh" : "check";
}
