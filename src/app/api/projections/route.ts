import { withAuth } from "@/lib/api-handler";
import { ok } from "@/lib/api-responses";
import { getProjectionData } from "@/lib/services/projection-service";
import { getOrCreateSettings } from "@/lib/services/settings-service";

export const GET = withAuth(
  async (_request, _ctx, userId) => {
    const { baseCurrency } = await getOrCreateSettings(userId);
    return ok(await getProjectionData(userId, baseCurrency), {
      headers: { "Cache-Control": "private, no-store" },
    });
  },
  { demo: "allow" },
);
