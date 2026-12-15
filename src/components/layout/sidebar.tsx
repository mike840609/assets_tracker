"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  BarChart3,
  ChartCandlestick,
  PanelLeft,
  History,
  LayoutDashboard,
  Search,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { canWarmMobileRoutes, scheduleMobilePrefetch } from "./mobile-prefetch";
import { useHideOnScroll } from "@/hooks/use-hide-on-scroll";
import { hapticTick } from "@/lib/haptics";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { QuickActions, type QuickAccount } from "@/components/dashboard/quick-actions";
import { SidebarTooltip } from "./sidebar-tooltip";
import { ProfileMenu, type Profile } from "./profile-menu";
import { AppIcon } from "./app-icon";
import { CLIENT_STORAGE_KEYS, readClientStorage, writeClientStorage } from "@/lib/client-storage";

const SIDEBAR_STORAGE_KEY = CLIENT_STORAGE_KEYS.sidebarCollapsed;
const SIDEBAR_COOKIE_KEY = "asset-tracker:sidebar-collapsed";
const SIDEBAR_VALUES = ["1", "0"] as const;
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // one year
const subscribePlatform = () => () => {};
const getMacPlatform = () => /Mac|iPhone|iPad/.test(navigator.platform);

// Mirror the collapsed flag into a cookie so the server can render the correct
// width on the next load (localStorage is client-only, which is what caused the
// expanded→collapsed flash on reload). localStorage stays the source of truth for
// in-session reads and cross-tab `storage` events.
function persistCollapsed(value: boolean) {
  const raw = value ? "1" : "0";
  writeClientStorage(window.localStorage, SIDEBAR_STORAGE_KEY, raw);
  document.cookie = `${SIDEBAR_COOKIE_KEY}=${raw}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}; samesite=lax`;
}

export function Sidebar({
  accounts,
  profile,
  defaultCollapsed = false,
  appVersion,
}: {
  accounts?: QuickAccount[];
  profile?: Profile;
  /** SSR seed read from the sidebar cookie, so the first paint matches the
   *  user's saved preference instead of always rendering expanded. */
  defaultCollapsed?: boolean;
  /** Passed in from the RSC layout so the (bilingual) changelog data never
   *  enters this client bundle — only the resolved version string does. */
  appVersion: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations();
  const collapsed = useSyncExternalStore(
    (onStoreChange) => {
      const handleChange = () => onStoreChange();
      window.addEventListener("storage", handleChange);
      window.addEventListener("sidebar-collapsed-change", handleChange);
      return () => {
        window.removeEventListener("storage", handleChange);
        window.removeEventListener("sidebar-collapsed-change", handleChange);
      };
    },
    () => readClientStorage(window.localStorage, SIDEBAR_STORAGE_KEY, SIDEBAR_VALUES) === "1",
    // Server + hydration snapshot: the cookie value the server already rendered
    // with. Matching it here means no post-hydration width swap (no flash).
    () => defaultCollapsed,
  );

  // Keep the cookie aligned with localStorage on mount, covering users who saved
  // the preference before the cookie existed (otherwise their first reload after
  // this change would still flash once).
  useEffect(() => {
    const stored = readClientStorage(window.localStorage, SIDEBAR_STORAGE_KEY, SIDEBAR_VALUES);
    if (stored)
      document.cookie = `${SIDEBAR_COOKIE_KEY}=${stored}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}; samesite=lax`;
  }, []);

  const toggleCollapsed = useCallback(() => {
    persistCollapsed(!collapsed);
    window.dispatchEvent(new Event("sidebar-collapsed-change"));
  }, [collapsed]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        !(event.ctrlKey || event.metaKey) ||
        !window.matchMedia("(min-width: 768px)").matches
      )
        return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          event.target.closest("input, textarea, select, [role=textbox]"))
      )
        return;
      if (event.key.toLowerCase() === "b" || event.key === "\\") {
        event.preventDefault();
        toggleCollapsed();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("sidebar:toggle", toggleCollapsed);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("sidebar:toggle", toggleCollapsed);
    };
  }, [toggleCollapsed]);

  const isMac = useSyncExternalStore(subscribePlatform, getMacPlatform, () => false);
  const searchShortcut = isMac ? "⌘K" : "Ctrl+K";
  const toggleShortcut = isMac ? "⌘B" : "Ctrl+B";
  const toggleLabel = t(collapsed ? "nav.expandSidebar" : "nav.collapseSidebar");
  const navItems = [
    { label: t("nav.dashboard"), href: "/", icon: LayoutDashboard },
    { label: t("nav.accounts"), href: "/accounts", icon: Wallet },
    { label: t("nav.goals"), href: "/goals", icon: Target },
    { label: t("nav.stocks"), href: "/stocks", icon: ChartCandlestick, divider: true },
    { label: t("nav.analysis"), href: "/analysis", icon: BarChart3 },
    { label: t("nav.projections"), href: "/projections", icon: TrendingUp },
    { label: t("nav.history"), href: "/history", icon: History, divider: true },
  ];

  return (
    // Base UI's modal focus manager sets aria-hidden on everything outside an open
    // dialog (markOthers). If a dialog opens before this streamed subtree hydrates,
    // React sees that attribute as a mismatch. It is owned by Base UI, not us, so
    // silence the warning for this element's own attributes only.
    <aside
      suppressHydrationWarning
      className={cn(
        "hidden md:flex flex-col border-r bg-sidebar/80 backdrop-blur-md text-sidebar-foreground glass z-10 shrink-0 transition-[width] duration-200 ease-out motion-reduce:transition-none overflow-x-hidden whitespace-nowrap",
        collapsed ? "w-[72px]" : "w-64",
      )}
    >
      <div
        className={cn(
          "flex h-20 [@media(max-height:669px)]:h-16 shrink-0 items-center border-b border-border/50",
          collapsed ? "justify-center" : "gap-3 px-4",
        )}
      >
        {!collapsed && (
          <>
            <AppIcon
              gradientId="sidebar-icon-g"
              className="size-8 shrink-0 drop-shadow-lg dark:drop-shadow-[0_4px_12px_rgba(52,211,153,0.25)]"
            />
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-bold tracking-tight text-foreground">{t("app.name")}</h1>
              <p className="truncate text-xs text-muted-foreground mt-0.5 font-medium">
                {t("app.subtitle")}
              </p>
            </div>
          </>
        )}
        <SidebarTooltip label={toggleLabel + " (" + toggleShortcut + ")"}>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={toggleLabel}
            aria-keyshortcuts="Control+B Meta+B"
            className="group relative inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {collapsed && (
              <AppIcon
                gradientId="sidebar-icon-g"
                className="absolute size-8 transition-opacity duration-150 group-hover:opacity-0 group-focus-visible:opacity-0 motion-reduce:transition-none"
              />
            )}
            <PanelLeft
              aria-hidden
              className={cn(
                "size-5",
                collapsed &&
                  "opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none",
              )}
            />
          </button>
        </SidebarTooltip>
      </div>
      <div className={cn("space-y-1 pt-2", collapsed ? "px-2" : "px-3")}>
        {accounts ? (
          <QuickActions accounts={accounts} sidebarCollapsed={collapsed} />
        ) : (
          <div className="h-10" />
        )}
        <SidebarTooltip
          label={
            collapsed ? t("commandPalette.openPalette") + " (" + searchShortcut + ")" : undefined
          }
        >
          <button
            onClick={() => window.dispatchEvent(new CustomEvent("command-palette:open"))}
            aria-label={t("commandPalette.openPalette")}
            aria-keyshortcuts="Control+K Meta+K"
            className={cn(
              "flex h-10 w-full items-center rounded-md text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
              collapsed ? "justify-center" : "gap-3 px-3",
            )}
          >
            <Search className="size-5 shrink-0 p-px" strokeWidth={1.8} />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">{t("commandPalette.searchHint")}</span>
                <kbd className="font-mono text-xs">{searchShortcut}</kbd>
              </>
            )}
          </button>
        </SidebarTooltip>
      </div>
      <nav
        className={cn(
          "flex min-h-0 flex-1 flex-col gap-1 mt-4 pb-2 [@media(max-height:669px)]:gap-0 [@media(max-height:669px)]:mt-2 overflow-y-auto overflow-x-hidden",
          collapsed ? "px-2" : "px-3",
        )}
      >
        {navItems.map((item) => {
          const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <SidebarTooltip key={item.href} label={collapsed ? item.label : undefined}>
              <Link
                aria-current={isActive ? "page" : undefined}
                aria-label={collapsed ? item.label : undefined}
                href={item.href}
                onMouseEnter={() => router.prefetch(item.href)}
                onFocus={() => router.prefetch(item.href)}
                className={cn(
                  "relative flex h-10 shrink-0 items-center rounded-md text-sm transition-colors motion-fast",
                  item.divider &&
                    "mt-4 before:absolute before:inset-x-3 before:-top-2.5 before:h-px before:bg-border/60 [@media(max-height:669px)]:mt-2 [@media(max-height:669px)]:before:-top-1",
                  collapsed ? "justify-center px-2" : "gap-3 px-3",
                  isActive
                    ? "bg-foreground/5 dark:bg-foreground/9 text-sidebar-foreground font-medium"
                    : "text-sidebar-foreground/75 hover:bg-foreground/3 dark:hover:bg-foreground/5 hover:text-foreground",
                )}
              >
                <Icon
                  aria-hidden
                  className={cn("size-5 shrink-0 p-px", isActive && "text-primary")}
                  strokeWidth={isActive ? 2 : 1.8}
                />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            </SidebarTooltip>
          );
        })}
      </nav>
      <div className="shrink-0 border-t border-border/50 p-2">
        {profile ? (
          <ProfileMenu profile={profile} collapsed={collapsed} appVersion={appVersion} />
        ) : (
          <div className="h-12" />
        )}
      </div>
    </aside>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations();
  const hidden = useHideOnScroll();
  const [isPending, startTransition] = useTransition();
  const [optimisticHref, setOptimisticHref] = useState<string | null>(null);

  const warmed = useRef(false);
  useEffect(() => {
    if (pathname !== "/" || warmed.current) return;
    return scheduleMobilePrefetch(() => {
      warmed.current = true;
      router.prefetch("/accounts");
      router.prefetch("/goals");
      // Plan mounts this dynamic child only after the viewport is known.
      // Warm its code, never the portfolio API or the user's stock data.
      void import("@/components/stocks/stock-tracker-view").catch(() => {});
    });
  }, [pathname, router]);

  // The mobile "Plan" tab opens the consolidated hub at /goals (Goals + Watchlist +
  // Projections sub-tabs). The bar is icon-only, so the tab's name lives in its
  // aria-label and the Target icon carries the hub promise — the sub-views have no
  // slot of their own in the 5-item bar.
  const navItems = [
    { label: t("nav.dashboard"), href: "/", icon: LayoutDashboard },
    { label: t("nav.accounts"), href: "/accounts", icon: Wallet },
    { label: t("nav.plan"), href: "/goals", icon: Target },
    { label: t("nav.analysis"), href: "/analysis", icon: BarChart3 },
    { label: t("nav.history"), href: "/history", icon: History },
  ];

  const resolveActive = (href: string) =>
    isPending
      ? href === "/"
        ? optimisticHref === "/"
        : (optimisticHref?.startsWith(href) ?? false)
      : href === "/"
        ? pathname === "/"
        : pathname.startsWith(href);

  // The active "pill" is a single shared element that glides between tabs instead
  // of each button toggling its own background. We measure the active button's box
  // and translate the pill there; only `transform` is transitioned (the buttons are
  // equal-width, so width/height stay constant). `animate` gates the transition on
  // for one frame after the first measurement so the pill places itself on mount
  // without sliding in from the left edge. Routes outside the tab bar (e.g.
  // /settings) leave activeIndex at -1, hiding the pill.
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [indicator, setIndicator] = useState<{
    x: number;
    w: number;
    y: number;
    h: number;
  } | null>(null);
  const [animate, setAnimate] = useState(false);
  const activeIndex = navItems.findIndex((item) => resolveActive(item.href));

  useEffect(() => {
    const measure = () => {
      const btn = activeIndex >= 0 ? itemRefs.current[activeIndex] : null;
      if (!btn) {
        setIndicator(null);
        return;
      }
      setIndicator({
        x: btn.offsetLeft,
        w: btn.offsetWidth,
        y: btn.offsetTop,
        h: btn.offsetHeight,
      });
    };
    measure();
    const nav = itemRefs.current[0]?.parentElement;
    if (!nav) return;
    const ro = new ResizeObserver(measure);
    ro.observe(nav);
    return () => ro.disconnect();
  }, [activeIndex]);

  useEffect(() => {
    if (indicator && !animate) {
      const id = requestAnimationFrame(() => setAnimate(true));
      return () => cancelAnimationFrame(id);
    }
  }, [indicator, animate]);

  // Proportions measured from Facebook's iOS tab bar: 49px tall (2 × 1px border +
  // 47px tap row), 12px side gutters, 22px above the screen bottom on a notched
  // iPhone (--mobile-dock-offset), and a 37px active pill inset within its cell.
  return (
    <nav
      className={cn(
        "md:hidden fixed left-1/2 -translate-x-1/2 bottom-[var(--mobile-dock-offset)] z-50 h-[49px] w-[calc(100%-1.5rem)] max-w-md flex items-stretch px-1 rounded-full border border-border/60 bg-background dark:bg-card shadow-[0_-4px_24px_-4px_rgba(0,0,0,0.15),0_4px_12px_-4px_rgba(0,0,0,0.1)] dark:shadow-[0_-6px_28px_-4px_rgba(0,0,0,0.5),0_4px_12px_-4px_rgba(0,0,0,0.3)] transition-transform motion-normal will-change-transform",
        hidden && "translate-y-[calc(100%+var(--mobile-dock-offset)+1rem)]",
      )}
    >
      {/* Sliding active-tab pill — sits behind the buttons, inset within the cell. */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute left-0 top-0",
          animate &&
            "transition-[transform,opacity] duration-[280ms] ease-[var(--ease-out-expo)] motion-reduce:transition-none",
        )}
        style={
          indicator
            ? {
                width: indicator.w,
                height: indicator.h,
                transform: `translate(${indicator.x}px, ${indicator.y}px)`,
                opacity: 1,
              }
            : { opacity: 0 }
        }
      >
        <span className="absolute inset-x-1.5 inset-y-[5px] rounded-full bg-primary/25" />
      </span>
      {navItems.map((item, i) => {
        const isActive = resolveActive(item.href);
        const Icon = item.icon;
        return (
          <button
            key={item.href}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            type="button"
            onTouchStart={() => {
              if (!isActive && canWarmMobileRoutes()) router.prefetch(item.href);
            }}
            onClick={() => {
              if (isPending && isActive) return;
              if (pathname === item.href) {
                document.querySelector("main")?.scrollTo({
                  top: 0,
                  behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                    ? "instant"
                    : "smooth",
                });
                return;
              }
              hapticTick();
              setOptimisticHref(item.href);
              startTransition(() => {
                router.push(item.href);
              });
            }}
            className="group relative flex flex-1 basis-0 min-w-0 min-h-11 items-center justify-center rounded-full select-none touch-manipulation transition-transform motion-fast will-change-transform active:scale-[0.92] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
            aria-label={item.label}
            aria-current={isActive ? "page" : undefined}
          >
            <span
              className={cn(
                "flex h-full w-full items-center justify-center rounded-full transition-colors motion-normal",
                isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground",
              )}
            >
              <Icon
                key={isActive ? "on" : "off"}
                className={cn(
                  "transition-transform motion-fast",
                  isActive ? "motion-safe:ios-tab-pop h-[22px] w-[22px]" : "h-5 w-5",
                )}
              />
            </span>
          </button>
        );
      })}
    </nav>
  );
}
