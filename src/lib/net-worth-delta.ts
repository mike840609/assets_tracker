/**
 * Direction of the hero's day-over-day change. Amounts display in whole currency
 * units (half away from zero), so anything under half a unit shows as 0 and must
 * read as flat — a "-$0" styled as a loss is noise, not a signal.
 */
export function deltaDirection(delta: number): "up" | "down" | "flat" {
  if (Math.abs(delta) < 0.5) return "flat";
  return delta > 0 ? "up" : "down";
}
