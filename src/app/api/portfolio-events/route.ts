import { withAuth } from "@/lib/api-handler";
import { failure, ok } from "@/lib/api-responses";
import { getPortfolioEvents } from "@/lib/services/portfolio-events";
import { rateLimitCheckWithPrune, rateLimitKeyForSubject } from "@/lib/rate-limit";
import { log } from "@/lib/logger";

export const GET = withAuth(
  async (request, _ctx, userId) => {
    const limited = rateLimitCheckWithPrune(request, {
      limit: 10,
      windowMs: 60_000,
      prefix: "portfolio-events",
      key: rateLimitKeyForSubject(userId, "portfolio-events"),
    });
    if (limited) return limited;
    try {
      return ok(await getPortfolioEvents(userId), {
        headers: { "Cache-Control": "private, no-store" },
      });
    } catch (error) {
      log.error("portfolio.events.unavailable", {
        errorType: error instanceof Error ? error.name : "unknown",
      });
      return failure("Upcoming events unavailable", 503);
    }
  },
  { demo: "allow" },
);
