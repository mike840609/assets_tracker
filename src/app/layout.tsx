import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import Script from "next/script";
import localFont from "next/font/local";
import { AppLaunch } from "@/components/layout/app-launch";
import { iosStartupImages, startupColors } from "@/lib/ios-startup";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { ColorSchemaProvider } from "@/components/layout/color-schema-context";
import { LazyToaster } from "@/components/layout/lazy-toaster";
import { PwaInstallPrompt } from "@/components/layout/pwa-install-prompt";
import { PwaInstallHint } from "@/components/layout/pwa-install-hint";
import { CustomSpeedInsights } from "@/components/layout/speed-insights";
import { HtmlLangSync } from "@/components/layout/html-lang-sync";
import { Analytics } from "@vercel/analytics/next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { pickMessages } from "@/lib/i18n-utils";
import { getAppUrl } from "@/lib/app-url";
import "./globals.css";

const geist = localFont({
  src: "./fonts/geist-latin.woff2",
  variable: "--font-geist",
  display: "swap",
  preload: true,
});

const geistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  variable: "--font-geist-mono",
  display: "swap",
  preload: false,
});

const appUrl = getAppUrl();
const appDescription = "Open-source, self-hosted net worth & portfolio tracker.";

export const metadata: Metadata = {
  metadataBase: appUrl,
  applicationName: "astt",
  title: "astt — Self-hosted Net Worth & Portfolio Tracker",
  description: appDescription,
  appleWebApp: {
    capable: true,
    title: "astt",
    statusBarStyle: "black-translucent",
    startupImage: iosStartupImages.map(({ url, media }) => ({ url, media })),
  },
  openGraph: {
    title: "astt — Self-hosted Net Worth & Portfolio Tracker",
    description: appDescription,
    url: appUrl,
    siteName: "astt",
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: "astt net worth dashboard on desktop and mobile",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "astt — Self-hosted Net Worth & Portfolio Tracker",
    description: appDescription,
    images: ["/twitter-image.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark light",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: startupColors.light },
    { media: "(prefers-color-scheme: dark)", color: startupColors.dark },
  ],
};

const enableVercelInsights = process.env.VERCEL === "1";
const localeBootstrapScript = `
  (() => {
    const cookie = document.cookie
      .split('; ')
      .find((entry) => entry.startsWith('NEXT_LOCALE='));
    const locale = cookie ? decodeURIComponent(cookie.slice('NEXT_LOCALE='.length)) : '';
    if (locale === 'zh-CN' || locale === 'zh-TW') {
      document.documentElement.lang = locale;
      return;
    }
    document.documentElement.lang = 'en-US';
  })();
`;

/**
 * Reads locale from NEXT_LOCALE cookie / Accept-Language header and
 * provides messages to client components. Wrapped in Suspense in the
 * root layout so the <html>/<body> shell is prerenderable without a
 * cookie read.
 */
async function LocaleProviders({ children }: { children: React.ReactNode }) {
  await getLocale();
  const messages = await getMessages();
  return (
    <NextIntlClientProvider
      messages={pickMessages(messages, [
        "app",
        "nav",
        "quickActions",
        "commandPalette",
        "common",
        "errors",
        "demo",
      ])}
    >
      <HtmlLangSync />
      {/* Disjoint audiences: Prompt = Android/Chromium beforeinstallprompt, Hint = iOS non-Safari. */}
      <PwaInstallPrompt />
      <PwaInstallHint />
      {children}
    </NextIntlClientProvider>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-US"
      className={`${geist.variable} ${geistMono.variable} h-full antialiased`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: localeBootstrapScript }} />
        {enableVercelInsights ? (
          <>
            <link rel="preconnect" href="https://va.vercel-scripts.com" crossOrigin="anonymous" />
            <link rel="dns-prefetch" href="https://va.vercel-scripts.com" />
          </>
        ) : null}
        <link rel="dns-prefetch" href="https://api.frankfurter.app" />
        <link rel="dns-prefetch" href="https://open.er-api.com" />
      </head>
      <body className="h-full flex flex-col md:flex-row overflow-hidden bg-background text-foreground">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          <ColorSchemaProvider>
            {/*
             * LocaleProviders reads the NEXT_LOCALE cookie — a runtime API.
             * Suspense keeps this cookie read out of the prerender pass so
             * static routes can produce a ◐ (Partial Prerender) shell.
             * The fallback is a non-null element to avoid the Next.js
             * "empty fallback above document body" anti-pattern.
             */}
            <Suspense fallback={<AppLaunch />}>
              <LocaleProviders>{children}</LocaleProviders>
            </Suspense>
            <LazyToaster />
            {enableVercelInsights ? (
              <>
                <Analytics />
                <CustomSpeedInsights />
              </>
            ) : null}
          </ColorSchemaProvider>
        </ThemeProvider>
        <Script id="pwa-sw" strategy="afterInteractive">{`
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js');
          }
        `}</Script>
      </body>
    </html>
  );
}
