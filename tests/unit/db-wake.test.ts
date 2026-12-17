import { afterEach, describe, expect, it, vi } from "vitest";

const query = vi.fn();
const neon = vi.fn(() => query);
const log = { info: vi.fn(), warn: vi.fn() };

vi.mock("@neondatabase/serverless", () => ({ neon }));
vi.mock("@/lib/logger", () => ({ log }));
vi.mock("@/lib/env", () => ({ DATABASE_URL: "postgresql://u:p@localhost:5432/app" }));

const { wakeDatabase } = await import("@/lib/db-wake");

const NEON_URL = "postgresql://u:p@ep-x-pooler.ap-southeast-1.aws.neon.tech/app?sslmode=require";

async function settle() {
  for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
}

afterEach(() => vi.clearAllMocks());

describe("wakeDatabase", () => {
  it("sends one SELECT 1 to a Neon database without waiting for it", async () => {
    query.mockReturnValueOnce(new Promise(() => {}));

    expect(wakeDatabase(NEON_URL)).toBeUndefined();
    await settle();

    expect(neon).toHaveBeenCalledWith(NEON_URL);
    expect(query).toHaveBeenCalledOnce();
    expect(query.mock.calls[0][0].join("")).toBe("SELECT 1");
    expect(log.info).not.toHaveBeenCalled();
  });

  it("does nothing for a database that is not on Neon", async () => {
    wakeDatabase();
    wakeDatabase("postgresql://u:p@db.internal:5432/app");
    await settle();

    expect(neon).not.toHaveBeenCalled();
  });

  it("logs how long the wake-up took", async () => {
    query.mockResolvedValueOnce([{ "?column?": 1 }]);

    wakeDatabase(NEON_URL);
    await settle();

    expect(log.info).toHaveBeenCalledWith("db.wake", { durationMs: expect.any(Number) });
  });

  it("swallows a failed wake-up and reports it as a warning", async () => {
    const error = new Error("compute unavailable");
    query.mockRejectedValueOnce(error);

    expect(() => wakeDatabase(NEON_URL)).not.toThrow();
    await settle();

    expect(log.warn).toHaveBeenCalledWith("db.wake_failed", {
      durationMs: expect.any(Number),
      error,
    });
  });
});
