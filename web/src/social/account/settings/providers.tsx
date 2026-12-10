"use client";

import { useMemo, useState } from "react";
import { useToast } from "@omerdlw/base-framework/notification";
import {
  Button,
  cn,
  HighlightGroup,
  SURFACE_META,
  SURFACE_STACK,
  SURFACE_TEXT,
  SURFACE_TITLE,
  tileVariants,
  useHighlight,
} from "@/design";
import {
  type LinkedIdentity,
  linkIdentity,
  unlinkIdentity,
} from "@/social/account/auth/api";
import {
  getAuthCallbackUrl,
  getAuthErrorMessage,
} from "@/social/account/auth/model";
import { OAUTH_PROVIDERS, type OAuthProvider } from "@/lib/site";
import { useAuth } from "@/social/account/auth/provider";
import { useTask } from "@/lib/hooks";
import { Mark } from "./panel";

const PROVIDER_LABELS: Record<OAuthProvider, { icon: string; label: string }> =
  {
    github: { icon: "simple-icons:github", label: "GitHub" },
    google: { icon: "simple-icons:google", label: "Google" },
  };

function providerOf(identity: LinkedIdentity): OAuthProvider | null {
  const name = identity.provider;
  return OAUTH_PROVIDERS.includes(name as OAuthProvider)
    ? (name as OAuthProvider)
    : null;
}

function ProviderRow({
  busy,
  connected,
  disabled,
  onAction,
  provider,
}: {
  busy: boolean;
  connected: boolean;
  disabled: boolean;
  onAction: () => void;
  provider: OAuthProvider;
}) {
  const highlight = useHighlight(provider);
  const { icon, label } = PROVIDER_LABELS[provider];
  return (
    <div
      className={cn(tileVariants(), "group relative isolate pr-2")}
      {...highlight.props}
    >
      {highlight.node}
      <Mark icon={icon} size={18} />
      <span className={SURFACE_TEXT}>
        <span className={SURFACE_TITLE}>{label}</span>
        <span
          className={cn(
            SURFACE_META,
            "flex items-center gap-1.5 group-hover:text-content-secondary",
            connected && "text-content-secondary",
          )}
        >
          {connected ? (
            <span className="size-1.5 shrink-0 rounded-full bg-watched" />
          ) : null}
          {connected ? "Connected" : "Not connected"}
        </span>
      </span>
      <Button
        aria-label={`${connected ? "Disconnect" : "Connect"} ${label}`}
        className="shrink-0"
        disabled={disabled}
        intent={connected ? "ghost" : "neutral"}
        loading={busy}
        onClick={onAction}
        shape="pill"
        size="sm"
      >
        {connected ? "Disconnect" : "Connect"}
      </Button>
    </div>
  );
}

export function ProvidersPanel({
  identities,
  reload,
}: {
  identities: LinkedIdentity[];
  reload: () => Promise<void>;
}) {
  const auth = useAuth();
  const toast = useToast();
  const [linking, setLinking] = useState<OAuthProvider | null>(null);
  const task = useTask({
    fallback: "Couldn't disconnect. Please try again",
    message: getAuthErrorMessage,
  });
  const [unlinkedIds, setUnlinkedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const active = useMemo(
    () => identities.filter((identity) => !unlinkedIds.has(identity.id)),
    [identities, unlinkedIds],
  );

  const connected = useMemo(() => {
    const linked = new Map<OAuthProvider, LinkedIdentity>();
    for (const identity of active) {
      const provider = providerOf(identity);
      if (provider) linked.set(provider, identity);
    }
    return linked;
  }, [active]);

  async function unlink(provider: OAuthProvider, identity: LinkedIdentity) {
    if (task.pending) return;
    const { label } = PROVIDER_LABELS[provider];
    await task.run(
      async () => {
        await unlinkIdentity(identity);
        setUnlinkedIds((ids) => new Set([...ids, identity.id]));
        toast(`${label} disconnected`);
        await reload();
        await auth.refresh();
      },
      {
        fallback: `Couldn't disconnect ${label}. Please try again`,
        key: provider,
      },
    );
  }

  async function link(provider: OAuthProvider) {
    if (linking) return;
    setLinking(provider);
    try {
      await linkIdentity(provider, getAuthCallbackUrl("/account"));
    } catch (error) {
      setLinking(null);
      toast(
        getAuthErrorMessage(
          error,
          `Couldn't connect ${PROVIDER_LABELS[provider].label}. Please try again`,
        ),
      );
    }
  }

  return (
    <HighlightGroup className={SURFACE_STACK}>
      {OAUTH_PROVIDERS.map((provider) => {
        const identity = connected.get(provider);
        return (
          <ProviderRow
            busy={identity ? task.busy(provider) : linking === provider}
            connected={Boolean(identity)}
            disabled={identity ? task.pending : Boolean(linking)}
            key={provider}
            onAction={() =>
              identity ? unlink(provider, identity) : link(provider)
            }
            provider={provider}
          />
        );
      })}
    </HighlightGroup>
  );
}
