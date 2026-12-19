"use client";

import {
  createElement,
  type JSX,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { usePathname } from "next/navigation";
import {
  ambientModule,
  configureAmbient,
} from "@omerdlw/base-framework/ambient";
import { contextMenuModule } from "@omerdlw/base-framework/context-menu";
import { controlsModule } from "@omerdlw/base-framework/controls";
import { dockModule } from "@omerdlw/base-framework/dock";
import { type AppRegistryEntry, Compose } from "@omerdlw/base-framework/kernel";
import { modalModule } from "@omerdlw/base-framework/modal";
import {
  configureNavigation,
  navigationModule,
  pathOf,
} from "@omerdlw/base-framework/navigation";
import { notificationModule } from "@omerdlw/base-framework/notification";
import { CoreProvider } from "@omerdlw/base-framework/provider";
import { DEFAULT_ACCOUNT_ICON } from "@/social/account/model";
import {
  AccountGuard,
  AccountProvider,
  AuthListener,
  SocialSync,
} from "@/social/account/provider";
import { AuthProvider } from "@/social/account/auth/provider";
import { ReviewLinks } from "@/social/reviews/controls";
import { SearchDockCommand } from "@/discover/search/command";
import { Cursor } from "@/motion/cursor/cursor";
import { AMBIENT_ANALYSIS, AMBIENT_CSS_VARS, SITE } from "@/lib/site";
import { TintedFavicon } from "@/screen/detail/intermission";
import { BackdropPreloader } from "@/design/primitives/backdrop";
import {
  DesignProvider,
  GlassEngine,
  Keyboard,
  LiquidTouch,
} from "@/design/provider";
import { DockHover } from "@/design/dock/control";
import { Icon, LOGO } from "@/design/primitives/icon";
import { SurfaceStyle } from "@/design/dock/surface";
import { TipHost } from "@/design/primitives/tooltip";

const APP_REGISTRY_ENTRIES: readonly AppRegistryEntry[] = Object.freeze([
  {
    type: "dock",
    items: {
      "/": {
        description: SITE.description,
        icon: createElement(Icon, { size: 22, svg: LOGO }),
        name: "home",
        title: SITE.name,
        path: "/",
        stackOrder: -2,
      },
      "/top-100": {
        description: "The IMDb Top 100 on one wall",
        icon: "solar:gallery-bold",
        name: "top-100",
        title: "IMDb Top 100",
        path: "/top-100",
      },
      "/account": {
        description: "Manage your account",
        icon: DEFAULT_ACCOUNT_ICON,
        name: "account",
        title: "Account",
        path: "/account",
        stackOrder: -1,
      },
    },
  },
]);

const FILM_PAGE = /^\/(?:movie|person)\/[^/]+$/;

configureAmbient({ analysis: AMBIENT_ANALYSIS, cssVars: AMBIENT_CSS_VARS });

configureNavigation({
  intent: { match: (href) => FILM_PAGE.test(pathOf(href)) },
  scroll: false,
});

const MODULES = Object.freeze([
  ambientModule,
  navigationModule,
  dockModule,
  controlsModule,
  contextMenuModule,
  modalModule,
  notificationModule,
]);

export function Providers({ children }: { children: ReactNode }): JSX.Element {
  return (
    <Compose
      providers={[
        AuthProvider,
        AccountProvider,
        DesignProvider,
        [
          CoreProvider,
          { modules: MODULES, registryEntries: APP_REGISTRY_ENTRIES },
        ],
      ]}
    >
      <Keyboard />
      <AuthListener />
      <AccountGuard />
      <SearchDockCommand />
      <DockHover />
      <SurfaceStyle />
      <SocialSync />
      <BackdropPreloader />
      {children}
      <ScrollReset />
      <TintedFavicon />
      <Cursor />
      <GlassEngine />
      <LiquidTouch />
      <TipHost />
      <ReviewLinks />
    </Compose>
  );
}

const accountOf = (path: string) => /^\/account\/[^/]+/.exec(path)?.[0];

function keepTabScroll(): void {
  const tabs = document.querySelector('[data-part="tabs"]');
  if (!tabs) return;
  const top = tabs.getBoundingClientRect().top + window.scrollY;
  if (window.scrollY > top) window.scrollTo({ top, behavior: "instant" });
}

function ScrollReset(): null {
  const pathname = usePathname();
  const last = useRef(pathname);
  const traversing = useRef(false);

  useEffect(() => {
    const onPop = () => {
      traversing.current = true;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useLayoutEffect(() => {
    if (last.current === pathname) return;
    const account = accountOf(last.current);
    last.current = pathname;
    const back = traversing.current;
    traversing.current = false;
    if (back || window.location.hash) return;
    if (account && account === accountOf(pathname)) return keepTabScroll();
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}
