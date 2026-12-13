import { describe, expect, it } from "vitest";
import { addCalendarDays, parseDateOnly } from "@/lib/calendar-date";

describe("calendar date-only utilities", () => {
  it("accepts only real canonical dates", () => {
    expect(parseDateOnly("2026-02-28")?.toISOString()).toBe("2026-02-28T00:00:00.000Z");
    expect(parseDateOnly("2024-02-29")).not.toBeNull();
    expect(parseDateOnly("2026-02-29")).toBeNull();
    expect(parseDateOnly("2026-2-03")).toBeNull();
    expect(parseDateOnly("03/02/2026")).toBeNull();
  });

  it("uses date-only UTC arithmetic across leap days", () => {
    expect(addCalendarDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addCalendarDays("2024-02-29", 1)).toBe("2024-03-01");
  });
});
