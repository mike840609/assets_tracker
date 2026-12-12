"use client";

import * as React from "react";
import { SwitcherShield } from "./switcher-shield";
import { useTheme, ThemeProvider as NextThemesProvider } from "next-themes";

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      <ThemeChrome />
      {children}
      <SwitcherShield />
    </NextThemesProvider>
  );
}

function ThemeChrome() {
  const { resolvedTheme } = useTheme();
  React.useEffect(() => {
    if (!resolvedTheme) return;
    const light = resolvedTheme === "light";
    const color = light ? "#f9fafb" : "#0d1f1e";
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'))
      meta.content = color;
    const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (manifest) manifest.href = light ? "/api/light-manifest" : "/manifest.webmanifest";
  }, [resolvedTheme]);
  return null;
}
