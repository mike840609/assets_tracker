import { Suspense } from "react";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { DocumentTitle } from "@/components/layout/document-title";
import { getSession } from "@/lib/auth-session";
import { DashboardContent } from "@/components/dashboard/dashboard-content";
import { DashboardPullRefresh } from "@/components/dashboard/dashboard-pull-refresh";
import { getTranslations, getMessages } from "next-intl/server";
import { NextIntlClientProvider } from "next-intl";
import { pickMessages } from "@/lib/i18n-utils";

const CLIENT_NAMESPACES = [
  "dashboard",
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

async function DashboardPageContent() {
  const session = await getSession();
  if (!session?.user?.id) return null;
  const userId = session.user.id;
  const [t, messages] = await Promise.all([getTranslations("dashboard"), getMessages()]);

  return (
    <NextIntlClientProvider messages={pickMessages(messages, CLIENT_NAMESPACES)}>
      <DashboardPullRefresh autoRefresh={!session.user.isDemo}>
        <div className="space-y-4 md:space-y-8 animate-in fade-in duration-200">
          <DashboardContent userId={userId} title={t("title")} />
        </div>
      </DashboardPullRefresh>
    </NextIntlClientProvider>
  );
}

export default function DashboardPage() {
  return (
    <>
      <DocumentTitle navKey="dashboard" />
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardPageContent />
      </Suspense>
    </>
  );
}
