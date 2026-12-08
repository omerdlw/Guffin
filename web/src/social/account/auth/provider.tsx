"use client";

import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useMemo,
} from "react";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { useSurfacePreload } from "@/design";
import {
  authClient,
  signOut as signOutClient,
  signOutOtherSessions,
} from "./api";
import type { SignOutScope } from "./model";
import { signInSurface } from "@/social/surfaces";
export interface AuthUser {
  email: string;
  id: string;
  image: string | null;
  name: string;
}

interface AuthContextValue {
  error: unknown;
  isAuthenticated: boolean;
  isReady: boolean;
  refresh: () => Promise<void>;
  sessionCreatedAt: string | null;
  signOut: (scope?: SignOutScope) => Promise<void>;
  user: AuthUser | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children?: ReactNode }) {
  const { data, error, isPending, refetch } = authClient.useSession();

  const refresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const signOut = useCallback(
    async (scope: SignOutScope = "local") => {
      if (scope === "others") {
        await signOutOtherSessions();
        return;
      }
      await signOutClient();
      await refetch();
    },
    [refetch],
  );

  const id = data?.user?.id ?? null;
  const email = data?.user?.email ?? "";
  const name = data?.user?.name ?? "";
  const image = data?.user?.image ?? null;
  const created = data?.session
    ? new Date(data.session.createdAt).toISOString()
    : null;

  const user = useMemo<AuthUser | null>(
    () => (id ? { email, id, image, name } : null),
    [email, id, image, name],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      error,
      isAuthenticated: Boolean(user),
      isReady: !isPending,
      refresh,
      sessionCreatedAt: created,
      signOut,
      user,
    }),
    [created, error, isPending, refresh, signOut, user],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const context = use(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}

export function useOpenSignIn(): () => void {
  const { openSurface } = useDockActions();
  useSurfacePreload(signInSurface);
  return useCallback(() => {
    void signInSurface.open(openSurface, {
      data: { next: window.location.pathname + window.location.search },
    });
  }, [openSurface]);
}
