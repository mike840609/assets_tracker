import { getEventFeedVersion } from "@/lib/services/event-feed-version";
import { EventFeedProvider } from "@/components/stocks/event-feed-provider";
import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Sidebar, MobileNav } from "@/components/layout/sidebar";
import type { Profile } from "@/components/layout/profile-menu";
import { AppLaunch } from "@/components/layout/app-launch";
import { MobileHeader } from "@/components/layout/mobile-header";
import { MobileMainShell } from "@/components/layout/mobile-main-shell";
import { PullToRefreshIndicator } from "@/components/layout/pull-to-refresh-indicator";
import { LaunchSyncBar } from "@/components/layout/launch-sync-bar";
import { CachedPageRefresh } from "@/components/layout/cached-page-refresh";
import { PrivacyModeProvider } from "@/components/layout/privacy-mode-context";
import { DensityProvider } from "@/components/layout/density-context";
import { PullToRefreshProvider } from "@/components/layout/pull-to-refresh-context";
import { LargeTitleProvider } from "@/components/layout/large-title-context";
import { LazyCommandPalette } from "@/components/layout/lazy-command-palette";
import { FxWarningBanner } from "@/components/layout/fx-warning-banner";
import { DemoModeBanner } from "@/components/demo/demo-mode-banner";
import { DemoResponseBoundary } from "@/components/demo/demo-response-boundary";
import { getAuthContext } from "@/lib/auth-session";
import { APP_VERSION } from "@/lib/changelog";

import { getQuickAccounts } from "@/components/dashboard/quick-accounts";

async function SidebarWithSession({
  userId,
  defaultCollapsed,
  profile,
}: {
  userId: string;
  defaultCollapsed: boolean;
  profile: Profile;
}) {
  return (
    <Sidebar
      accounts={await getQuickAccounts(userId)}
      profile={profile}
      defaultCollapsed={defaultCollapsed}
      appVersion={APP_VERSION}
    />
  );
}

// Each page renders its own localized <title> via DocumentTitle; clear the root
// title so authenticated pages don't carry two <title> tags.
export const metadata: Metadata = { title: null };

export default function MainLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <Suspense fallback={<AppLaunch />}>
      <AuthenticatedMainLayout>{children}</AuthenticatedMainLayout>
    </Suspense>
  );
}

async function AuthenticatedMainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const context = await getAuthContext();
  if (context.status === "demo-expired" || context.status === "demo-disabled") {
    redirect(`/demo/expired?reason=${context.status}`);
  }
  if (context.status !== "active") redirect("/login?stale-session=1");
  const demoExpiry =
    context.principal.kind === "demo" ? context.principal.expiresAt.toISOString() : null;

  const avatar = {
    image: context.session.user.image,
    name: context.session.user.name,
    isDemo: context.principal.kind === "demo",
  };

  // Seed the sidebar's collapsed width from the cookie so SSR matches the saved
  // preference (no expanded→collapsed flash on reload).
  const defaultCollapsed = (await cookies()).get("asset-tracker:sidebar-collapsed")?.value === "1";

  return (
    <div className="contents">
      <DensityProvider>
        <PrivacyModeProvider>
          <LargeTitleProvider>
            <PullToRefreshProvider>
              <Suspense
                fallback={<Sidebar defaultCollapsed={defaultCollapsed} appVersion={APP_VERSION} />}
              >
                <SidebarWithSession
                  userId={context.principal.userId}
                  defaultCollapsed={defaultCollapsed}
                  profile={{ ...avatar, email: context.session.user.email }}
                />
              </Suspense>
              <PullToRefreshIndicator />
              <LaunchSyncBar />
              <CachedPageRefresh />
              <MobileMainShell>
                <div className={demoExpiry ? "sticky top-0 z-40 md:contents" : "contents"}>
                  <MobileHeader
                    profile={avatar}
                    accounts={getQuickAccounts(context.principal.userId)}
                    disableAutoHide={demoExpiry !== null}
                  />
                  {demoExpiry ? <DemoModeBanner expiresAt={demoExpiry} /> : null}
                </div>
                <div className="mx-auto w-full max-w-7xl 2xl:max-w-[88rem] p-4 md:p-6">
                  <Suspense fallback={null}>
                    <FxWarningBanner />
                  </Suspense>
                  <EventFeedProvider version={await getEventFeedVersion(context.principal.userId)}>
                    {children}
                  </EventFeedProvider>
                </div>
              </MobileMainShell>
              {demoExpiry ? <DemoResponseBoundary /> : null}
              <MobileNav />
              <LazyCommandPalette />
            </PullToRefreshProvider>
          </LargeTitleProvider>
        </PrivacyModeProvider>
      </DensityProvider>
    </div>
  );
}
