import { describe, expect, it } from "vitest";
import { periodChanges } from "@/components/dashboard/period-changes";

describe("dashboard net worth changes", () => {
  it("uses the previous close as Monday begins in Taiwan and excludes future snapshots", () => {
    const rows = periodChanges(
      [
        { date: "2024-03-02", netWorth: 80 },
        { date: "2024-03-03", netWorth: 90 },
        { date: "2024-12-31", netWorth: 100 },
        { date: "2025-02-28", netWorth: 200 },
        { date: "2025-03-02", netWorth: 120 },
        { date: "2025-03-03", netWorth: 140 },
        { date: "2025-03-04", netWorth: 1000 },
      ],
      150,
      new Date("2025-03-02T16:00:00Z"),
    );
    expect(rows.map(({ period, date, amount }) => [period, date, amount])).toEqual([
      ["week", "2025-03-02", 30],
      ["month", "2025-02-28", -50],
      ["year", "2024-12-31", 50],
      ["trailingYear", "2024-03-03", 60],
    ]);
    expect(rows[0].percent).toBe(25);
    expect(rows[1].percent).toBe(-25);
  });

  it("distinguishes missing history, a zero opening balance and a negative one", () => {
    const rows = periodChanges(
      [
        { date: "2025-02-25", netWorth: -100 },
        { date: "2025-03-02", netWorth: 0 },
      ],
      -80,
      new Date("2025-03-04T10:00:00Z"),
    );
    expect(rows[0]).toMatchObject({ amount: -80, percent: null });
    expect(rows[1]).toMatchObject({ amount: 20, percent: 20 });
    expect(rows[2]).toEqual({ period: "year", date: null, amount: null, percent: null });
    expect(rows[3]).toEqual({ period: "sinceFirst", date: "2025-02-25", amount: 20, percent: 20 });
  });

  it("uses the latest close at least 90 Taiwan calendar days ago and the first reading", () => {
    const rows = periodChanges(
      [
        { date: "2025-06-01", netWorth: 80 },
        { date: "2025-07-03", netWorth: 100 },
        { date: "2025-07-04", netWorth: 140 },
      ],
      120,
      new Date("2025-09-30T16:00:00Z"),
    );
    expect(rows.slice(2)).toEqual([
      { period: "past90Days", date: "2025-07-03", amount: 20, percent: 20 },
      { period: "sinceFirst", date: "2025-06-01", amount: 40, percent: 50 },
    ]);
  });

  it("keeps a valid year-to-date baseline when only the past year is unavailable", () => {
    const rows = periodChanges(
      [
        { date: "2024-11-01", netWorth: 80 },
        { date: "2024-12-31", netWorth: 100 },
        { date: "2025-04-01", netWorth: 120 },
      ],
      140,
      new Date("2025-08-31T09:00:00Z"),
    );
    expect(rows[2]).toMatchObject({ period: "year", date: "2024-12-31", amount: 40 });
    expect(rows[3]).toMatchObject({ period: "sinceFirst", date: "2024-11-01", amount: 60 });
  });

  it("does not use today's reading or a future reading as the first comparison", () => {
    const today = new Date("2025-03-04T10:00:00Z");
    for (const history of [
      [],
      [{ date: "2025-03-04", netWorth: 1 }],
      [{ date: "2025-03-05", netWorth: 2 }],
    ]) {
      const rows = periodChanges(history, 100, today);
      expect(rows.map((row) => row.period)).toEqual(["week", "month", "year", "trailingYear"]);
      expect(
        rows.every((row) => row.date === null && row.amount === null && row.percent === null),
      ).toBe(true);
    }
  });

  it("clamps leap day to February 28 and keeps cents", () => {
    const rows = periodChanges(
      [
        { date: "2023-02-28", netWorth: 1.1 },
        { date: "2023-03-01", netWorth: 9 },
      ],
      1.2,
      new Date("2024-02-29T10:00:00Z"),
    );
    expect(rows[3]).toMatchObject({ date: "2023-02-28", amount: 0.1 });
  });
});
