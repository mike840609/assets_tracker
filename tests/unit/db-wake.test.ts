import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const query = vi.fn();
const neon = vi.fn(() => query);

vi.mock("@neondatabase/serverless", () => ({ neon }));
vi.mock("@/lib/env", () => ({ DATABASE_URL: "postgresql://u:p@localhost:5432/app" }));

const NEON_URL = "postgresql://u:p@ep-x-pooler.ap-southeast-1.aws.neon.tech/app?sslmode=require";

async function settle() {
  for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
}

// Each test gets a fresh module: the wake interval is per process.
let wakeDatabase: (typeof import("@/lib/db-wake"))["wakeDatabase"];
beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-17T00:00:00Z"));
  ({ wakeDatabase } = await import("@/lib/db-wake"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("wakeDatabase", () => {
  it("sends one SELECT 1 to a Neon database and hands back the wake to keep alive", async () => {
    let answer: (rows: unknown[]) => void = () => {};
    query.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));

    const wake = wakeDatabase(NEON_URL);
    let done = false;
    void wake?.then(() => (done = true));
    await settle();

    expect(neon).toHaveBeenCalledWith(NEON_URL);
    expect(query).toHaveBeenCalledOnce();
    expect(query.mock.calls[0][0].join("")).toBe("SELECT 1");
    // The caller keeps the instance alive until the database has answered.
    expect(done).toBe(false);
    answer([]);
    await settle();
    expect(done).toBe(true);
  });

  it("does nothing for a database that is not on Neon", async () => {
    expect(wakeDatabase()).toBeUndefined();
    expect(wakeDatabase("postgresql://u:p@db.internal:5432/app")).toBeUndefined();
    await settle();

    expect(neon).not.toHaveBeenCalled();
  });

  it("wakes once a minute at most, however many requests arrive", async () => {
    query.mockResolvedValue([]);
    // Settle between calls: concurrent dynamic imports of a vi.mock'ed module do
    // not all resolve, which would hide a missing throttle.
    expect(wakeDatabase(NEON_URL)).toBeInstanceOf(Promise);
    await settle();
    expect(wakeDatabase(NEON_URL)).toBeUndefined();
    await settle();
    vi.setSystemTime(new Date("2026-12-17T00:00:59Z"));
    expect(wakeDatabase(NEON_URL)).toBeUndefined();
    await settle();
    expect(query).toHaveBeenCalledOnce();

    vi.setSystemTime(new Date("2026-12-17T00:01:00Z"));
    wakeDatabase(NEON_URL);
    await settle();
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("swallows a failed wake-up, so keeping it alive can never fail the request", async () => {
    query.mockRejectedValueOnce(new Error("compute unavailable"));

    await expect(wakeDatabase(NEON_URL)).resolves.toBeUndefined();
  });
});
