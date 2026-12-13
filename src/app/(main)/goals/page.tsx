import { DocumentTitle } from "@/components/layout/document-title";
import { Suspense } from "react";
import { getSession } from "@/lib/auth-session";
import { getOrCreateSettings } from "@/lib/services/settings-service";
import { computeGoalsWithProgress } from "@/lib/services/goal-service";
import { fetchUserAccountsWithHoldings } from "@/lib/services/net-worth-service";
import { getProjectionData } from "@/lib/services/projection-service";
import { getCachedTrackedStocks } from "@/lib/services/stock-watch-service";
import { getMessages, getTranslations } from "next-intl/server";
import { NextIntlClientProvider } from "next-intl";
import { headers } from "next/headers";
import { pickMessages } from "@/lib/i18n-utils";
import { LargeTitleHeading } from "@/components/layout/large-title-heading";
import { GoalsView } from "@/components/goals/goals-view";
import { isMobileUserAgent } from "@/lib/mobile-hub-route";
import { parseMobilePlanTab, type MobilePlanTab } from "@/components/goals/mobile-plan-tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { GoalWithProgress, SerializedAccount } from "@/lib/types";
import type { ProjectionData } from "@/lib/services/projection-service";
import type { SerializedTrackedStock } from "@/lib/services/stock-watch-service";

const CLIENT_NAMESPACES = [
  "goals",
  "common",
  "nav",
  "projections",
  "stocks",
  "holdingSearch",
  "freshness",
  "toast",
  "categories",
];

type GoalsPageProps = {
  searchParams: Promise<{ tab?: string }>;
};

function PanelSkeleton() {
  return (
    <Card className="h-[300px]">
      <CardContent className="flex h-full flex-col gap-3 pt-6">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-4 w-full max-w-xs" />
        <div className="mt-auto grid gap-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </CardContent>
    </Card>
  );
}

type GoalsViewEagerProps = {
  goalsWithProgress?: GoalWithProgress[];
  baseCurrency: string;
  accounts?: SerializedAccount[];
};

type GoalsPanelData = {
  projectionData?: ProjectionData;
  stocks?: SerializedTrackedStock[];
};

function getGoalsPanelData({
  userId,
  isMobile,
  activeTab,
  baseCurrency,
}: {
  userId: string;
  isMobile: boolean;
  activeTab: MobilePlanTab;
  baseCurrency: string;
}): Promise<GoalsPanelData> {
  if (isMobile && activeTab === "goals") return Promise.resolve({});
  if (isMobile && activeTab === "watchlist") {
    return getCachedTrackedStocks(userId).then((stocks) => ({ stocks }));
  }
  if (isMobile && activeTab === "projections") {
    return getProjectionData(userId, baseCurrency).then((projectionData) => ({ projectionData }));
  }

  return Promise.all([
    getProjectionData(userId, baseCurrency),
    getCachedTrackedStocks(userId),
  ]).then(([projectionData, stocks]) => ({
    projectionData,
    stocks,
  }));
}

async function GoalsDeferredData({
  requestedTab,
  eagerProps,
  panelDataP,
}: {
  requestedTab?: MobilePlanTab;
  eagerProps: GoalsViewEagerProps;
  panelDataP: Promise<GoalsPanelData>;
}) {
  const panelData = await panelDataP;

  return (
    <GoalsView
      {...eagerProps}
      requestedTab={requestedTab}
      projectionData={panelData.projectionData}
      stocks={panelData.stocks}
    />
  );
}

export default async function GoalsPage({ searchParams }: GoalsPageProps) {
  const session = await getSession();
  if (!session?.user?.id) return null;
  const userId = session.user.id;
  const [{ tab }, requestHeaders] = await Promise.all([searchParams, headers()]);
  const isMobile = isMobileUserAgent(requestHeaders.get("user-agent"));
  const requestedTab = isMobile && tab !== undefined ? parseMobilePlanTab(tab) : undefined;
  const activeTab = requestedTab ?? (isMobile ? "watchlist" : "goals");

  const settingsP = getOrCreateSettings(userId);
  const goalsDataP =
    !isMobile || activeTab === "goals"
      ? settingsP.then(async (settings) => {
          const [goalsWithProgress, rawAccounts] = await Promise.all([
            computeGoalsWithProgress(userId, settings.baseCurrency),
            fetchUserAccountsWithHoldings(userId),
          ]);
          return { goalsWithProgress, rawAccounts };
        })
      : Promise.resolve(undefined);
  const panelDataP = settingsP.then((settings) =>
    getGoalsPanelData({
      userId,
      isMobile,
      activeTab,
      baseCurrency: settings.baseCurrency,
    }),
  );
  const [t, navT, messages, settings, goalsData] = await Promise.all([
    getTranslations("goals"),
    getTranslations("nav"),
    getMessages(),
    settingsP,
    goalsDataP,
  ]);

  const accounts = goalsData?.rawAccounts.map(({ holdings: _h, ...rest }) => rest);

  return (
    <NextIntlClientProvider messages={pickMessages(messages, CLIENT_NAMESPACES)}>
      <DocumentTitle navKey="goals" />
      <div className="space-y-4 md:space-y-8 animate-in fade-in duration-200">
        <LargeTitleHeading>
          <span className="md:hidden">{navT("plan")}</span>
          <span className="hidden md:inline">{t("title")}</span>
        </LargeTitleHeading>
        <Suspense fallback={<PanelSkeleton />}>
          <GoalsDeferredData
            requestedTab={requestedTab}
            eagerProps={{
              goalsWithProgress: goalsData?.goalsWithProgress,
              baseCurrency: settings.baseCurrency,
              accounts,
            }}
            panelDataP={panelDataP}
          />
        </Suspense>
      </div>
    </NextIntlClientProvider>
  );
}
