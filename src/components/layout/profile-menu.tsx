"use client";

import { SidebarTooltip } from "@/components/layout/sidebar-tooltip";

import { REPO_URL } from "@/lib/repo";
import { GitHubMark } from "./github-mark";
import { ProfileAvatar, profileName, type AvatarProfile } from "./profile-avatar";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import {
  ChevronUp,
  Eye,
  EyeOff,
  History,
  Keyboard,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Sun,
} from "lucide-react";
import { signOut } from "next-auth/react";
import { exitPublicDemoAction } from "@/app/demo/actions";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePrivacyMode } from "./privacy-mode-context";

export type Profile = AvatarProfile & { email?: string | null };

const themes = [
  ["light", Sun],
  ["dark", Moon],
  ["system", Monitor],
] as const;

export function ProfileMenu({
  profile,
  collapsed,
  appVersion,
}: {
  profile: Profile;
  collapsed: boolean;
  appVersion: string;
}) {
  const t = useTranslations();
  const { theme, setTheme } = useTheme();
  const { privacyMode, togglePrivacyMode } = usePrivacyMode();
  const { name, email, isDemo } = profile;
  const displayName = isDemo ? t("demo.banner.title") : profileName(name) || t("nav.profileMenu");
  return (
    <DropdownMenu>
      <SidebarTooltip label={collapsed ? t("nav.profileMenu") : undefined}>
        <DropdownMenuTrigger
          aria-label={t("nav.profileMenu")}
          className={cn(
            "group flex h-12 w-full items-center gap-2 rounded-lg text-sm font-medium transition-colors hover:bg-sidebar-accent data-popup-open:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring",
            collapsed ? "justify-center" : "px-2",
          )}
        >
          <ProfileAvatar profile={profile} />
          {!collapsed && (
            <>
              <span className="flex-1 truncate text-left">{displayName}</span>
              <ChevronUp className="size-4 text-muted-foreground group-data-popup-open:rotate-180" />
            </>
          )}
        </DropdownMenuTrigger>
      </SidebarTooltip>
      <DropdownMenuContent
        side={collapsed ? "right" : "top"}
        align={collapsed ? "end" : "start"}
        sideOffset={12}
        className="w-60 max-w-[calc(100vw-2rem)] p-1.5 duration-150 motion-reduce:animate-none [&_[role=menuitem]]:min-h-9 [&_[role=menuitem]]:gap-3"
      >
        <div className="px-2 py-2">
          <p className="truncate text-sm font-medium">{displayName}</p>
          {!isDemo && email && (
            <p className="truncate text-xs text-muted-foreground">
              {privacyMode ? "••••••" : email}
            </p>
          )}
        </div>
        <DropdownMenuSeparator className="my-1.5" />
        <DropdownMenuItem onClick={togglePrivacyMode}>
          {privacyMode ? <EyeOff /> : <Eye />}
          {t(privacyMode ? "common.showValues" : "common.hideValues")}
          <DropdownMenuShortcut>
            {typeof navigator !== "undefined" && /Mac/.test(navigator.platform) ? "⌘;" : "Ctrl+;"}
          </DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuRadioGroup
          aria-label={t("common.theme.label")}
          value={theme}
          onValueChange={setTheme}
          className="mt-1 grid grid-cols-3 gap-1 rounded-lg bg-muted/70 p-1"
        >
          {themes.map(([value, Icon]) => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              closeOnClick={false}
              className="min-h-10 justify-center gap-1 px-1 text-xs text-muted-foreground aria-checked:bg-background aria-checked:font-medium aria-checked:text-primary aria-checked:shadow-sm focus-visible:ring-2 focus-visible:ring-ring [&>[data-slot=dropdown-menu-radio-item-indicator]]:hidden"
            >
              <Icon aria-hidden />
              {t("common.theme." + value)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator className="my-1.5" />
        <DropdownMenuItem render={<Link href="/settings" />}>
          <Settings />
          {t("nav.settings")}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => window.dispatchEvent(new CustomEvent("command-palette:open"))}
        >
          <Keyboard />
          {t("nav.keyboardShortcuts")}
          <DropdownMenuShortcut>?</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/changelog" prefetch={false} />}>
          <History />
          {t("nav.profileChangelog")}
          <DropdownMenuShortcut>v{appVersion}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem render={<a href={REPO_URL} target="_blank" rel="noopener noreferrer" />}>
          <GitHubMark />
          {t("nav.sourceCode")}
        </DropdownMenuItem>
        <DropdownMenuSeparator className="my-1.5" />
        <DropdownMenuItem
          onClick={() => (isDemo ? exitPublicDemoAction() : signOut({ callbackUrl: "/login" }))}
        >
          <LogOut />
          {t(isDemo ? "demo.banner.actions.exit" : "commandPalette.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
