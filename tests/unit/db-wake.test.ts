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
let wakeDatabase: (url?: string) => void;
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
  it("sends one SELECT 1 to a Neon database without waiting for it", async () => {
    query.mockReturnValueOnce(new Promise(() => {}));

    expect(wakeDatabase(NEON_URL)).toBeUndefined();
    await settle();

    expect(neon).toHaveBeenCalledWith(NEON_URL);
    expect(query).toHaveBeenCalledOnce();
    expect(query.mock.calls[0][0].join("")).toBe("SELECT 1");
  });

  it("does nothing for a database that is not on Neon", async () => {
    wakeDatabase();
    wakeDatabase("postgresql://u:p@db.internal:5432/app");
    await settle();

    expect(neon).not.toHaveBeenCalled();
  });

  it("wakes once a minute at most, however many requests arrive", async () => {
    query.mockResolvedValue([]);
    // Settle between calls: concurrent dynamic imports of a vi.mock'ed module do
    // not all resolve, which would hide a missing throttle.
    wakeDatabase(NEON_URL);
    await settle();
    wakeDatabase(NEON_URL);
    await settle();
    vi.setSystemTime(new Date("2026-12-17T00:00:59Z"));
    wakeDatabase(NEON_URL);
    await settle();
    expect(query).toHaveBeenCalledOnce();

    vi.setSystemTime(new Date("2026-12-17T00:01:00Z"));
    wakeDatabase(NEON_URL);
    await settle();
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("swallows a failed wake-up", async () => {
    query.mockRejectedValueOnce(new Error("compute unavailable"));
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    try {
      expect(() => wakeDatabase(NEON_URL)).not.toThrow();
      await settle();
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });
});
