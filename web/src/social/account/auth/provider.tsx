"use client";

import { createContext, type ReactNode, use } from "react";
import { useDockActions } from "@omerdlw/base-framework/dock";
import {
  authClient,
  signOut as signOutClient,
  signOutOtherSessions,
} from "./api";
import type { SignOutScope } from "./model";
import { signInSurface } from "@/social/surfaces";
import { useSurfacePreload } from "@/design/dock/define";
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

  const refresh = async () => {
    await refetch();
  };

  const signOut = async (scope: SignOutScope = "local") => {
    if (scope === "others") {
      await signOutOtherSessions();
      return;
    }
    await signOutClient();
    await refetch();
  };

  const id = data?.user?.id ?? null;
  const email = data?.user?.email ?? "";
  const name = data?.user?.name ?? "";
  const image = data?.user?.image ?? null;
  const created = data?.session
    ? new Date(data.session.createdAt).toISOString()
    : null;

  const user: AuthUser | null = id ? { email, id, image, name } : null;

  const value: AuthContextValue = {
    error,
    isAuthenticated: Boolean(user),
    isReady: !isPending,
    refresh,
    sessionCreatedAt: created,
    signOut,
    user,
  };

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
  return () => {
    void signInSurface.open(openSurface, {
      data: { next: window.location.pathname + window.location.search },
    });
  };
}
