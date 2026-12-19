"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  DOCK_EVENTS,
  useDockActions,
  useSurfacePreload,
} from "@omerdlw/base-framework/dock";
import { globalEvents } from "@omerdlw/base-framework/events";
import { useToast } from "@omerdlw/base-framework/notification";
import {
  requestEmailCode,
  signInSeedAccount,
  signInWithOAuth,
  signInWithPasskey,
  signInWithPasskeyAutofill,
} from "./api";
import {
  OAUTH_PROVIDERS,
  type OAuthProvider,
  SEED_EMAIL_DOMAIN,
} from "@/lib/site";
import {
  getAuthCallbackUrl,
  getAuthErrorMessage,
  sanitizeNextPath,
} from "./model";
import { verificationSurface } from "@/social/surfaces";
import { Button, Link } from "@/design/primitives/button";
import { defineSurface } from "@/design/dock/define";
import { Icon } from "@/design/primitives/icon";
import { Input } from "@/design/primitives/input";
import { Spinner } from "@/design/primitives/loader";
import { SurfacePart, SurfaceStage } from "@/design/dock/surface";
import { Field } from "@/design/primitives/field";
type SignInMethod = OAuthProvider | "email" | "passkey";

interface SignInData {
  email?: string;
  next?: string | null;
}

interface SignInSurfaceProps {
  close?: (result?: { success?: boolean }) => void;
  data?: SignInData;
}

const SIGN_IN_SURFACE_WIDTH = 340;

const REDIRECT_TIMEOUT_MS = 12000;

const SIGN_IN_METHODS: Record<SignInMethod, { icon: string; label: string }> = {
  email: { icon: "solar:letter-bold", label: "Email" },
  github: { icon: "simple-icons:github", label: "GitHub" },
  google: { icon: "simple-icons:google", label: "Google" },
  passkey: { icon: "solar:key-bold", label: "Passkey" },
};

function isSeedEmail(email: string): boolean {
  return (
    process.env.NEXT_PUBLIC_SEED_LOGIN === "1" &&
    email.trim().toLowerCase().endsWith(`@${SEED_EMAIL_DOMAIN}`)
  );
}

function showSigningIn(description: string) {
  globalEvents.emit(DOCK_EVENTS.STATUS_SET, {
    description,
    duration: 0,
    flow: "login",
    icon: <Spinner size={24} />,
    priority: 110,
    themeType: "LOGIN",
    title: "Signing In",
    type: "LOGIN",
  });
}

function clearSigningIn() {
  globalEvents.emit(DOCK_EVENTS.STATUS_CLEAR, { flow: "login", type: "LOGIN" });
}

function usePostAuthRedirect(next?: string | null): string {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const current = `${pathname || "/"}${query ? `?${query}` : ""}`;
  return sanitizeNextPath(next || current, "/");
}

function MethodButton({
  busy,
  disabled,
  method,
  onSelect,
  primary = false,
}: {
  busy: boolean;
  disabled: boolean;
  method: SignInMethod;
  onSelect: (method: SignInMethod) => void;
  primary?: boolean;
}) {
  const { icon, label } = SIGN_IN_METHODS[method];
  return (
    <Button
      intent={primary ? "primary" : "neutral"}
      aria-label={`Continue with ${label}`}
      onClick={() => onSelect(method)}
      disabled={disabled}
      loading={busy}
      width="full"
    >
      <Icon className="shrink-0" icon={icon} size={16} />
      <span className="truncate">{`Continue with ${label}`}</span>
    </Button>
  );
}

function SignInSurface({ close, data = {} }: SignInSurfaceProps) {
  const { openSurface } = useDockActions();
  const toast = useToast();
  const [active, setActive] = useState<SignInMethod | null>(null);
  const redirectTimer = useRef<number | null>(null);
  const postAuthRedirect = usePostAuthRedirect(data.next);

  useEffect(
    () => () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
    },
    [],
  );

  async function startSignIn(method: OAuthProvider | "passkey") {
    setActive(method);
    showSigningIn(
      method === "passkey"
        ? "Preparing passkey sign-in"
        : `Redirecting to ${SIGN_IN_METHODS[method].label} sign-in`,
    );

    let redirecting = false;
    try {
      if (method === "passkey") {
        await signInWithPasskey();
        close?.({ success: true });
        window.location.replace(postAuthRedirect);
        return;
      }
      await signInWithOAuth(method, getAuthCallbackUrl(postAuthRedirect));
      redirecting = true;
      redirectTimer.current = window.setTimeout(
        clearSigningIn,
        REDIRECT_TIMEOUT_MS,
      );
    } catch (error) {
      clearSigningIn();
      toast(
        getAuthErrorMessage(error, "Couldn't sign you in. Please try again"),
      );
    } finally {
      if (!redirecting) setActive(null);
    }
  }

  function selectMethod(method: SignInMethod) {
    if (active) return;
    if (method === "email") {
      openSurface(
        emailSignInSurface({
          data: { email: data.email?.trim(), next: postAuthRedirect },
        }),
      );
      return;
    }
    void startSignIn(method);
  }

  return (
    <SurfaceStage className="flex flex-col gap-2.5">
      <SurfacePart name="item">
        <MethodButton
          busy={active === "passkey"}
          disabled={Boolean(active)}
          method="passkey"
          onSelect={selectMethod}
          primary
        />
      </SurfacePart>
      <SurfacePart className="grid w-full gap-2.5" name="item">
        {(["email", ...OAUTH_PROVIDERS] as const).map((method) => (
          <MethodButton
            busy={active === method}
            disabled={Boolean(active)}
            key={method}
            method={method}
            onSelect={selectMethod}
          />
        ))}
      </SurfacePart>
      <SurfacePart
        as="p"
        className="px-4 pt-0.5 text-center text-caption text-balance text-content-tertiary"
        index={2}
        name="note"
      >
        By continuing you agree to the{" "}
        <Link
          variant="inline"
          href="/terms"
          onClick={() => close?.()}
          prefetch={false}
        >
          Terms
        </Link>{" "}
        and the{" "}
        <Link
          variant="inline"
          href="/privacy"
          onClick={() => close?.()}
          prefetch={false}
        >
          Privacy Policy
        </Link>
        .
      </SurfacePart>
    </SurfaceStage>
  );
}

function EmailSignInSurface({ data = {} }: SignInSurfaceProps) {
  const { openSurface } = useDockActions();
  useSurfacePreload(verificationSurface);
  const toast = useToast();
  const [email, setEmail] = useState(() => data.email?.trim() ?? "");
  const postAuthRedirect = usePostAuthRedirect(data.next);

  useEffect(() => {
    let mounted = true;
    signInWithPasskeyAutofill()
      .then((signedIn) => {
        if (signedIn && mounted) window.location.replace(postAuthRedirect);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [postAuthRedirect]);

  const [, submit, pending] = useActionState<null, FormData>(async () => {
    const target = email.trim();
    if (!target) {
      toast("Enter your email address");
      return null;
    }
    try {
      if (isSeedEmail(target)) {
        await signInSeedAccount(target);
        window.location.replace(postAuthRedirect);
        return null;
      }
      await requestEmailCode(target);
    } catch (error) {
      toast(
        getAuthErrorMessage(error, "Couldn't send your code. Please try again"),
      );
      return null;
    }
    verificationSurface.open(openSurface, {
      data: { email: target, next: postAuthRedirect },
    });
    return null;
  }, null);

  return (
    <SurfaceStage>
      <form action={submit} className="flex flex-col gap-2.5">
        <SurfacePart name="item">
          <Field hideLabel label="Email">
            <Input
              autoComplete="email webauthn"
              disabled={pending}
              name="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Email"
              required
              type="email"
              value={email}
            />
          </Field>
        </SurfacePart>
        <SurfacePart name="item">
          <Button
            intent="primary"
            width="full"
            disabled={pending}
            loading={pending}
            type="submit"
          >
            <span className="truncate">Continue with email</span>
          </Button>
        </SurfacePart>
      </form>
    </SurfaceStage>
  );
}

const emailSignInSurface = defineSurface<{ data: SignInData }>({
  component: EmailSignInSurface,
  title: "Sign In",
  width: SIGN_IN_SURFACE_WIDTH,
});

export const signInSurface = defineSurface<{ data: SignInData }>({
  component: SignInSurface,
  title: "Sign In",
  width: SIGN_IN_SURFACE_WIDTH,
});
