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
import {
  ActionArrival,
  CardTilt,
  DesignProvider,
  DockCompact,
  GlassEngine,
  LiquidTouch,
  Logo,
  NoTab,
  SurfaceStyle,
  TipHost,
} from "@/ui";
import { DEFAULT_ACCOUNT_ICON } from "@/features/account/model";
import {
  AccountGuard,
  AccountProvider,
  SocialSync,
} from "@/features/account/provider";
import { BackdropPreloader } from "@/features/artwork/components/backdrop-preloader";
import { AuthListener, AuthProvider } from "@/features/auth/provider";
import { ReviewLinks } from "@/features/reviews/components/review-links";
import { SearchDockCommand } from "@/features/search/components/search-command";
import { ScrollDriver, useScrollDriver } from "@/motion/core/react";
import { Cursor } from "@/motion/effects/cursor";
import { TintedFavicon } from "@/motion/effects/intermission";
import { AMBIENT_ANALYSIS, AMBIENT_CSS_VARS } from "@/shared/ambient";
import { SITE } from "@/shared/site";

const APP_REGISTRY_ENTRIES: readonly AppRegistryEntry[] = Object.freeze([
  {
    type: "dock",
    items: {
      "/": {
        description: SITE.description,
        icon: createElement(Logo, { size: 22 }),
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
      <AuthListener />
      <AccountGuard />
      <SearchDockCommand />
      <DockCompact />
      <SurfaceStyle />
      <SocialSync />
      <BackdropPreloader />
      {children}
      <ScrollReset />
      <TintedFavicon />
      <ScrollDriver />
      <Cursor />
      <GlassEngine />
      <LiquidTouch />
      <NoTab />
      <TipHost />
      <CardTilt />
      <ReviewLinks />
      <ActionArrival />
    </Compose>
  );
}

function ScrollReset(): null {
  const pathname = usePathname();
  const driver = useScrollDriver();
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
    last.current = pathname;
    const back = traversing.current;
    traversing.current = false;
    if (back || window.location.hash) return;
    if (driver.active) driver.to(0, { immediate: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, driver]);

  return null;
}
