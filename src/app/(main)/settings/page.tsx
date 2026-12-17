import { SettingsColumns } from "./settings-columns";
import { DocumentTitle } from "@/components/layout/document-title";
import {
  SettingsForm,
  AppearanceSettings,
  MarketDataSettings,
} from "@/components/settings/settings-form";
import { DataManagement } from "@/components/settings/data-management";
import { InstallAppCard } from "@/components/settings/install-app-card";
import {
  PrivacySecurity,
  SettingsProfile,
  SessionActions,
} from "@/components/settings/privacy-security";
import { VersionCard } from "@/components/settings/version-card";
import { GitHubMark } from "@/components/layout/github-mark";
import { REPO_URL } from "@/lib/repo";
import { signOut } from "@/auth";
import { getSession } from "@/lib/auth-session";
import { getMarketFreshness } from "@/lib/services/market-freshness";
import { getOrCreateSettings } from "@/lib/services/settings-service";
import { getTranslations, getMessages } from "next-intl/server";
import { NextIntlClientProvider } from "next-intl";
import { pickMessages } from "@/lib/i18n-utils";
import { LargeTitleHeading } from "@/components/layout/large-title-heading";

const CLIENT_NAMESPACES = [
  "settings",
  "toast",
  "languages",
  "dataManagement",
  "freshness",
  "dashboardActions",
  "common",
  "demo",
];

async function SettingsContent() {
  const session = await getSession();
  if (!session?.user?.id) return null;
  const userId = session.user.id;
  const isDemo = session.user.isDemo;
  const settingsPromise = getOrCreateSettings(userId);
  const [t, allMessages, settings, freshness] = await Promise.all([
    getTranslations("settings"),
    getMessages(),
    settingsPromise,
    settingsPromise.then(({ baseCurrency }) => getMarketFreshness(userId, baseCurrency)),
  ]);

  return (
    <NextIntlClientProvider messages={pickMessages(allMessages, CLIENT_NAMESPACES)}>
      <div className="space-y-8 max-w-2xl lg:max-w-6xl lg:px-1 pb-16 animate-in fade-in duration-200">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <LargeTitleHeading>{t("title")}</LargeTitleHeading>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-foreground/80 transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <GitHubMark className="h-3.5 w-3.5" />
              {t("openSourceBadge")}
            </a>
          </div>
          <SettingsProfile
            profile={{ name: session.user.name, image: session.user.image, isDemo }}
            email={session.user.email}
          />
        </div>

        <SettingsColumns
          appearance={<AppearanceSettings />}
          preferences={
            <SettingsForm
              // The form copies these into state; a refresh that changes them
              // (a cached launch, another device) must not leave stale values
              // that the next save would write back.
              key={`${settings.baseCurrency}|${settings.secondaryCurrency ?? ""}|${settings.locale ?? ""}`}
              currentCurrency={settings.baseCurrency}
              currentSecondaryCurrency={settings.secondaryCurrency}
              currentLocale={settings.locale}
            />
          }
          privacy={<PrivacySecurity />}
          sync={<MarketDataSettings freshness={freshness} />}
          backup={<DataManagement isDemo={isDemo} />}
          about={<VersionCard />}
          install={<InstallAppCard />}
          session={
            <SessionActions
              isDemo={isDemo}
              signOutAction={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            />
          }
        />
      </div>
    </NextIntlClientProvider>
  );
}

export default function SettingsPage() {
  return (
    <>
      <DocumentTitle navKey="settings" />
      <SettingsContent />
    </>
  );
}
