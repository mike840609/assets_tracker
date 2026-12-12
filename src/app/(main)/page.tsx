import { Suspense } from "react";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { fetchUserAccountsWithHoldings } from "@/lib/services/net-worth-service";
import { DocumentTitle } from "@/components/layout/document-title";
import { getSession } from "@/lib/auth-session";
import { DashboardContent } from "@/components/dashboard/dashboard-content";
import { DashboardPullRefresh } from "@/components/dashboard/dashboard-pull-refresh";
import { getTranslations, getMessages } from "next-intl/server";
import { NextIntlClientProvider } from "next-intl";
import { pickMessages } from "@/lib/i18n-utils";
import { LargeTitleHeading } from "@/components/layout/large-title-heading";

const CLIENT_NAMESPACES = [
  "dashboard",
  "quickActions",
  "dashboardActions",
  "freshness",
  "history",
  "trendChart",
  "allocationChart",
  "currencyExposure",
  "concentration",
  "accountsSummary",
  "netWorthCard",
  "goalsMilestone",
  "stocks",
  "analysis",
  "categories",
  "common",
];

async function DashboardShortcuts({ userId }: { userId: string }) {
  const accounts = await fetchUserAccountsWithHoldings(userId);
  return (
    <QuickActions
      accounts={accounts.map(({ id, name, currency, category, type }) => ({
        id,
        name,
        currency,
        category,
        type,
      }))}
    />
  );
}

async function DashboardPageContent() {
  const session = await getSession();
  if (!session?.user?.id) return null;
  const userId = session.user.id;
  const [t, messages] = await Promise.all([getTranslations("dashboard"), getMessages()]);

  return (
    <NextIntlClientProvider messages={pickMessages(messages, CLIENT_NAMESPACES)}>
      <DashboardPullRefresh>
        <div className="space-y-4 md:space-y-8 animate-in fade-in duration-200">
          <div className="flex items-center justify-between mb-2">
            <LargeTitleHeading>{t("title")}</LargeTitleHeading>
            <Suspense fallback={null}>
              <DashboardShortcuts userId={userId} />
            </Suspense>
          </div>

          <DashboardContent userId={userId} />
        </div>
      </DashboardPullRefresh>
    </NextIntlClientProvider>
  );
}

export default function DashboardPage() {
  return (
    <>
      <DocumentTitle navKey="dashboard" />
      <DashboardPageContent />
    </>
  );
}
