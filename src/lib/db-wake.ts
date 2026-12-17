import "server-only";
import { DATABASE_URL } from "@/lib/env";

// Neon suspends a compute after about five idle minutes. Within a minute of the
// last wake it is still up: that request's own page queries kept it so.
const WAKE_INTERVAL_MS = 60_000;
let lastWakeAt = Number.NEGATIVE_INFINITY;

/**
 * Wakes a scaled-to-zero Neon compute with one HTTP `SELECT 1`. The proxy calls
 * this for signed-in requests only, so anonymous and bot traffic never keeps the
 * database awake, and a cold start's first query finds it already up. Returns
 * the wake (it never rejects) for the caller to keep alive without awaiting it,
 * or nothing when no wake is needed.
 * ponytail: no logging; the logger would load Sentry into the proxy's cold boot.
 * A failed wake only means the page's first query wakes the database, as before.
 */
export function wakeDatabase(url: string = DATABASE_URL): Promise<void> | undefined {
  const now = Date.now();
  if (!url.includes("neon.tech") || now - lastWakeAt < WAKE_INTERVAL_MS) return;
  lastWakeAt = now;
  return import("@neondatabase/serverless")
    .then(({ neon }) => neon(url)`SELECT 1`)
    .then(
      () => {},
      () => {},
    );
}
