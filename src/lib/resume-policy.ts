export function resumePolicy(elapsedMs: number) {
  if (elapsedMs < 30_000) return "keep";
  return elapsedMs > 300_000 ? "refresh" : "check";
}

// An online event must not downgrade an outstanding full refresh to a session check.
export function resumeQueue() {
  let pending = 0;
  return (elapsed: number, available: boolean) => {
    pending = Math.max(pending, elapsed);
    if (!available) return "keep";
    const action = resumePolicy(pending);
    pending = 0;
    return action;
  };
}
