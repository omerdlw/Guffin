"use client";

import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  DOCK_EVENTS,
  useDockActions,
  useDockRegistration,
  useDockSelector,
} from "@omerdlw/base-framework/dock";
import { globalEvents } from "@omerdlw/base-framework/events";
import { useGlobalEvent } from "@omerdlw/base-framework/hooks";
import { REGISTRY_SOURCES } from "@omerdlw/base-framework/kernel";
import { getCurrentPath } from "@omerdlw/base-framework/utils";
import { useDockCommands, useSurfacePreload } from "@/design";
import { resetRouterCache } from "./actions";
import { AUTH_EVENTS } from "@/social/account/auth/model";
import { useAuth } from "@/social/account/auth/provider";
import {
  signInSurface,
  followsSurface,
  accountNotificationsSurface,
  accountSetupSurface,
  movieLogSurface,
} from "@/social/surfaces";
import { SOCIAL_EVENTS } from "@/social/follows/model";
import { accountHref } from "@/lib/site";
import { fetchCurrentAccount, fetchInboxCount, fetchUnreadCount } from "./api";
import {
  accountMeta,
  clearLastKnownAccount,
  type CurrentAccount,
  DEFAULT_ACCOUNT_ICON,
  NOTIFICATIONS_ICON,
  NOTIFICATIONS_TITLE,
  saveLastKnownAccount,
  signedInStatus,
} from "./model";
interface AccountState {
  account: CurrentAccount | null;
  error: unknown;
  isLoading: boolean;
}

interface AccountContextValue extends AccountState {
  refresh: () => Promise<void>;
}

const INITIAL_ACCOUNT_STATE: AccountState = Object.freeze({
  account: null,
  error: null,
  isLoading: false,
});

const NOTIFICATIONS_ACTION_KEY = "social.notifications";

const NOTIFICATIONS_ACTION_ORDER = -10;

const SIGN_OUT_ACTION_KEY = "auth.sign-out";

const SIGN_OUT_ACTION_ORDER = 30;

const ACCOUNT_ENTRY_PATH = "/account";

const SIGN_OUT_REDIRECT_DELAY_MS = 450;

const SYNC_INTERVAL_MS = 60_000;

const SYNC_MIN_GAP_MS = 10_000;

const succeeded = (result: unknown) =>
  (result as { success?: boolean } | undefined)?.success === true;

const AccountContext = createContext<AccountContextValue | null>(null);

export function AccountProvider({ children }: { children?: ReactNode }) {
  const auth = useAuth();
  const userId = auth.isAuthenticated ? (auth.user?.id ?? null) : null;
  const [state, setState] = useState<AccountState>(INITIAL_ACCOUNT_STATE);

  const refresh = useCallback(async () => {
    if (!userId) {
      setState(INITIAL_ACCOUNT_STATE);
      return;
    }
    setState((current) => ({ ...current, error: null, isLoading: true }));
    try {
      const account = await fetchCurrentAccount();
      setState({ account, error: null, isLoading: false });
    } catch (error) {
      setState((current) => ({ ...current, error, isLoading: false }));
      throw error;
    }
  }, [userId]);

  useEffect(() => {
    if (auth.isReady) void refresh().catch(() => null);
  }, [auth.isReady, refresh]);

  const value = useMemo(() => ({ ...state, refresh }), [refresh, state]);

  return <AccountContext value={value}>{children}</AccountContext>;
}

export function useAccount(): AccountContextValue {
  const context = use(AccountContext);
  if (!context) {
    throw new Error("useAccount must be used inside AccountProvider");
  }
  return context;
}

function useRemoteCount(
  fetchCount: () => Promise<number>,
  event: (typeof SOCIAL_EVENTS)[keyof typeof SOCIAL_EVENTS],
  enabled: boolean,
): number {
  const [count, setCount] = useState(0);

  const load = useCallback(() => {
    if (enabled) void fetchCount().then(setCount, () => null);
  }, [enabled, fetchCount]);

  useEffect(load, [load]);
  useGlobalEvent(event, load, { debounceMs: 150 });

  return enabled ? count : 0;
}

function useSignInPrompt({
  isReady,
  signedIn,
}: {
  isReady: boolean;
  signedIn: boolean;
}): void {
  const pathname = usePathname();
  const router = useRouter();
  const { openSurface } = useDockActions();
  const prompted = useRef<string | null>(null);
  const signedInRef = useRef(signedIn);

  useEffect(() => {
    signedInRef.current = signedIn;
  }, [signedIn]);

  useEffect(() => {
    if (signedIn || pathname !== ACCOUNT_ENTRY_PATH) {
      prompted.current = null;
      return;
    }
    if (!isReady || prompted.current === pathname) return;

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled || prompted.current === pathname) return;
      prompted.current = pathname;
      void signInSurface
        .open(openSurface, { data: { next: getCurrentPath() } })
        .then((result) => {
          if (cancelled) return;
          if (
            !succeeded(result) &&
            !signedInRef.current &&
            window.location.pathname === ACCOUNT_ENTRY_PATH
          ) {
            router.replace("/");
          }
          prompted.current = null;
        });
    });

    return () => {
      cancelled = true;
    };
  }, [isReady, openSurface, pathname, router, signedIn]);
}

function sameAccountPath(a: string, b: string): boolean {
  const clean = (path: string) => {
    try {
      return decodeURIComponent(path).replace(/\/+$/, "").toLowerCase();
    } catch {
      return path.replace(/\/+$/, "").toLowerCase();
    }
  };
  return clean(a) === clean(b);
}

export interface Inbox {
  count: number;
  open: () => void;
}

export function useInbox(): Inbox | null {
  const auth = useAuth();
  const { account } = useAccount();
  const { openSurface } = useDockActions();
  const signedIn = auth.isAuthenticated;
  const count = useRemoteCount(
    fetchInboxCount,
    SOCIAL_EVENTS.INBOX_CHANGE,
    signedIn && Boolean(account?.isPrivate),
  );

  const open = useCallback(() => {
    if (!account) return;
    void followsSurface.open(openSurface, {
      data: {
        canManageRequests: true,
        displayName: account.displayName,
        tab: "inbox",
        userId: account.id,
        username: account.username,
      },
    });
  }, [account, openSurface]);

  return useMemo(
    () => (signedIn && count > 0 ? { count, open } : null),
    [count, open, signedIn],
  );
}

function AccountDockRegistration(): null {
  const auth = useAuth();
  const { account } = useAccount();
  const pathname = usePathname();
  useSurfacePreload(followsSurface);

  const signedIn = auth.isAuthenticated;
  const ownPath = account?.username
    ? accountHref(account.username)
    : ACCOUNT_ENTRY_PATH;

  const dockConfig = useMemo(
    () => ({
      description:
        (signedIn && account?.username && accountMeta(account)) ||
        "Manage your account",
      icon: (signedIn && account?.avatarUrl) || DEFAULT_ACCOUNT_ICON,
      keepWhenDescendant: (activePath?: unknown) =>
        typeof activePath === "string" &&
        activePath.startsWith(ACCOUNT_ENTRY_PATH) &&
        !sameAccountPath(activePath, ACCOUNT_ENTRY_PATH) &&
        !sameAccountPath(activePath, ownPath),
      path: ACCOUNT_ENTRY_PATH,
      targetPath: ownPath,
      title: (signedIn && account?.displayName) || "Account",
    }),
    [account, ownPath, signedIn],
  );

  const onOwnAccount = sameAccountPath(pathname, ownPath);
  useDockRegistration(onOwnAccount ? null : dockConfig, {
    priority: 200,
    source: REGISTRY_SOURCES.DYNAMIC,
  });
  useSignInPrompt({ isReady: auth.isReady, signedIn });

  return null;
}

function AccountSetupPrompt(): null {
  const auth = useAuth();
  const { account } = useAccount();
  const pathname = usePathname();
  const { openSurface } = useDockActions();
  useSurfacePreload(accountSetupSurface);
  const setupOpen = useDockSelector((state) =>
    accountSetupSurface.shows(state.activeSurfaceEntry?.component),
  );
  const prompted = useRef(false);
  const incomplete =
    pathname === ACCOUNT_ENTRY_PATH && account !== null && !account.username;

  useGlobalEvent(AUTH_EVENTS.SETUP_REQUIRED, () => {
    void accountSetupSurface.open(openSurface);
  });

  useEffect(() => {
    if (!auth.isReady || !auth.isAuthenticated || prompted.current) return;
    if (setupOpen) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("setup") !== "account" && !incomplete) return;

    prompted.current = true;
    url.searchParams.delete("setup");
    url.searchParams.delete("next");
    window.history.replaceState(null, "", url.toString());
    queueMicrotask(() => void accountSetupSurface.open(openSurface));
  }, [auth.isAuthenticated, auth.isReady, incomplete, openSurface, setupOpen]);

  return null;
}

function formatBadgeCount(count: number): string | null {
  if (count <= 0) return null;
  return count > 99 ? "99+" : String(count);
}

function AccountDockActions(): null {
  const auth = useAuth();
  const router = useRouter();
  const { closeSurface, openSurface } = useDockActions();
  useSurfacePreload(accountNotificationsSurface);
  useGlobalEvent(SOCIAL_EVENTS.OPEN_MOVIE_LOG, (data) => {
    void movieLogSurface.open(openSurface, { data });
  });
  const notificationsOpen = useDockSelector((state) =>
    accountNotificationsSurface.shows(state.activeSurfaceEntry?.component),
  );
  const signedIn = auth.isReady && auth.isAuthenticated;
  const unreadCount = useRemoteCount(
    fetchUnreadCount,
    SOCIAL_EVENTS.NOTIFICATION_CHANGE,
    auth.isAuthenticated,
  );

  const toggleNotifications = useCallback(
    (event?: { preventDefault(): void; stopPropagation(): void }) => {
      event?.preventDefault();
      event?.stopPropagation();
      if (notificationsOpen) {
        closeSurface();
        return;
      }
      void accountNotificationsSurface.open(openSurface);
    },
    [closeSurface, notificationsOpen, openSurface],
  );

  const signOut = useCallback(async () => {
    await auth.signOut("local");
    window.setTimeout(() => router.replace("/"), SIGN_OUT_REDIRECT_DELAY_MS);
  }, [auth, router]);

  const actions = useMemo(
    () => [
      {
        badge: formatBadgeCount(unreadCount),
        icon: NOTIFICATIONS_ICON,
        key: NOTIFICATIONS_ACTION_KEY,
        onClick: toggleNotifications,
        order: NOTIFICATIONS_ACTION_ORDER,
        tooltip: NOTIFICATIONS_TITLE,
        visible: signedIn,
      },
      {
        icon: "solar:logout-3-bold",
        key: SIGN_OUT_ACTION_KEY,
        onClick: () => void signOut(),
        order: SIGN_OUT_ACTION_ORDER,
        tooltip: "Exit",
        visible: signedIn,
      },
    ],
    [signOut, signedIn, toggleNotifications, unreadCount],
  );

  useDockCommands(actions);

  return null;
}

export function AccountGuard() {
  return (
    <>
      <AccountDockRegistration />
      <AccountSetupPrompt />
      <AccountDockActions />
    </>
  );
}

export function SocialSync(): null {
  const auth = useAuth();
  const userId = auth.isAuthenticated ? (auth.user?.id ?? null) : null;

  useEffect(() => {
    if (!userId) return;

    let last = Date.now();
    const sync = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - last < SYNC_MIN_GAP_MS) return;
      last = Date.now();
      globalEvents.emit(SOCIAL_EVENTS.NOTIFICATION_CHANGE);
      globalEvents.emit(SOCIAL_EVENTS.INBOX_CHANGE);
    };

    const timer = window.setInterval(sync, SYNC_INTERVAL_MS);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [userId]);

  return null;
}

const STATUS_DURATION_MS = 3000;

function takeOAuthReturnFlag(): boolean {
  const url = new URL(window.location.href);
  if (url.searchParams.get("auth") !== "login") return false;
  url.searchParams.delete("auth");
  window.history.replaceState(null, "", url.toString());
  return true;
}

export function AuthListener(): null {
  const auth = useAuth();
  const { account: currentAccount } = useAccount();
  const lastAccount = useRef(currentAccount);
  const resolved = useRef(false);
  const previousUserId = useRef<string | null>(null);

  useEffect(() => {
    if (!currentAccount) return;
    lastAccount.current = currentAccount;
    saveLastKnownAccount(currentAccount);
  }, [currentAccount]);

  useEffect(() => {
    if (!auth.isReady) return;
    const userId = auth.user?.id ?? null;
    const returnedFromOAuth = takeOAuthReturnFlag();
    const settled = resolved.current;

    if (
      userId &&
      (returnedFromOAuth || (settled && previousUserId.current !== userId))
    ) {
      const details = signedInStatus({
        account: currentAccount || lastAccount.current,
        user: auth.user,
      });
      globalEvents.emit(DOCK_EVENTS.STATUS_SET, {
        ...details,
        duration: STATUS_DURATION_MS,
        type: "LOGIN",
      });
    } else if (settled && !userId && previousUserId.current) {
      clearLastKnownAccount();
      globalEvents.emit(DOCK_EVENTS.STATUS_SET, {
        description: "See you soon",
        duration: STATUS_DURATION_MS,
        icon: "solar:logout-3-bold",
        title: "Signed out",
        type: "LOGOUT",
      });
    }

    if (settled && previousUserId.current !== userId) {
      void resetRouterCache().catch(() => null);
    }

    resolved.current = true;
    previousUserId.current = userId;
  }, [auth.isReady, auth.user, currentAccount]);

  return null;
}
