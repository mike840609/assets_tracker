import "server-only";
import { DATABASE_URL } from "@/lib/env";
import { log } from "@/lib/logger";

/**
 * Wakes a scaled-to-zero Neon compute with one HTTP `SELECT 1` and never waits
 * for it. Called while a cold instance is still booting, so the compute is up by
 * the time the first real query (the session principal) opens its WebSocket.
 * The proxy instance boots first and calls this too, giving the head start.
 */
export function wakeDatabase(url: string = DATABASE_URL): void {
  if (!url.includes("neon.tech")) return;
  const started = Date.now();
  void import("@neondatabase/serverless")
    .then(({ neon }) => neon(url)`SELECT 1`)
    .then(
      () => log.info("db.wake", { durationMs: Date.now() - started }),
      (error: unknown) => log.warn("db.wake_failed", { durationMs: Date.now() - started, error }),
    );
}
