import { cache } from "react";
import { fetchUserAccountsWithHoldings } from "@/lib/services/net-worth-service";

// Share the dashboard read and serialize only the fields needed by the picker.
export const getQuickAccounts = cache(async (userId: string) => {
  const accounts = await fetchUserAccountsWithHoldings(userId);
  return accounts.map(({ id, name, currency, category, type }) => ({
    id,
    name,
    currency,
    category,
    type,
  }));
});
