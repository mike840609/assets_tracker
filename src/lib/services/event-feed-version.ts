import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { randomUUID } from "node:crypto";

// A browser can reuse a feed across pages until a membership mutation expires
// these same user-scoped tags. No additional portfolio read or user ID in the UI.
export async function getEventFeedVersion(userId: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(`accounts:${userId}`, `stocks:${userId}`);
  return randomUUID();
}
