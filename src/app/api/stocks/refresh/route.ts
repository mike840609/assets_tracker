import { revalidateTag } from "next/cache";
import { withAuth } from "@/lib/api-handler";
import { ok } from "@/lib/api-responses";
import { rateLimitCheckWithPrune, rateLimitKeyForSubject } from "@/lib/rate-limit";
import { refreshTrackedStockPrices } from "@/lib/services/stock-watch-service";

export const POST = withAuth(
  async (request, _ctx, userId, principal) => {
    // Tighter than the quote endpoint: each call fans out to Yahoo for every
    // tracked symbol. Keyed per-user so a shared IP can't exhaust the budget.
    const limited = rateLimitCheckWithPrune(request, {
      limit: 10,
      prefix: "stocks-refresh",
      key: rateLimitKeyForSubject(userId, "stocks-refresh"),
    });
    if (limited) return limited;

    const result = await refreshTrackedStockPrices(userId, {
      redactIdentifiers: principal.kind === "demo",
    });
    // A successful check can advance quote timestamps without changing prices.
    if (result.updated > 0) revalidateTag(`stocks:${userId}`, { expire: 0 });
    return ok(result);
  },
  { demo: "market-refresh" },
);
