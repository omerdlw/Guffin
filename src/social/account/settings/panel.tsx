"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { type Task, useTask } from "@omerdlw/base-framework/notification";
import {
  getUserIdentities,
  type LinkedIdentity,
  listPasskeys,
  type Passkey,
} from "@/social/account/auth/api";
import { getAuthErrorMessage } from "@/social/account/auth/model";
import { useAuth } from "@/social/account/auth/provider";
import { requestJson } from "@/lib/http";
import type { AuthSession } from "./sessions";
import { Icon } from "@/design/primitives/icon";
import { SURFACE_PANEL } from "@/design/dock/surface";
import { cn } from "@/design/tokens";

type MarkTone = "danger" | "lit" | "plain";

const MARK_TONE_CLASS: Record<MarkTone, string> = {
  danger: "bg-danger/15 text-danger",
  lit: "bg-accent/15 text-accent",
  plain:
    "bg-fill text-content-secondary group-hover:bg-fill-hover group-hover:text-content",
};

export function Mark({
  icon,
  size = 20,
  tone = "plain",
}: {
  icon: string;
  size?: number;
  tone?: MarkTone;
}) {
  return (
    <span
      className={cn(
        "center size-10 shrink-0",
        "rounded-[calc(var(--radius-card)-6px)]",
        MARK_TONE_CLASS[tone],
      )}
    >
      <Icon className="ui-glyph center" icon={icon} size={size} />
    </span>
  );
}

export function PanelNotice({ icon, text }: { icon: string; text: string }) {
  return (
    <div
      className={cn(
        SURFACE_PANEL,
        "flex flex-col items-center gap-2 p-6 text-center",
      )}
    >
      <Icon className="text-content-tertiary" icon={icon} size={22} />
      <span className="text-footnote font-medium text-content-tertiary">
        {text}
      </span>
    </div>
  );
}

export function useSecurityTask(reload: () => Promise<void>): Task {
  const task = useTask({
    fallback: "Couldn't finish that. Please try again",
    message: getAuthErrorMessage,
  });
  return {
    ...task,
    run: (work, options) =>
      task.run(async () => {
        const value = await work();
        await reload();
        return value;
      }, options),
  };
}

export function useSecurity(enabled: boolean) {
  const auth = useAuth();
  const [sessions, setSessions] = useState<AuthSession[]>([]);
  const [passkeys, setPasskeys] = useState<Passkey[]>([]);
  const [identities, setIdentities] = useState<LinkedIdentity[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = async () => {
    if (!auth.isAuthenticated) return;
    setLoading(true);
    try {
      const [sessionList, passkeyList, identityList] = await Promise.all([
        requestJson<{ sessions: AuthSession[] }>("/api/auth/sessions", {
          notifyOnUnauthorized: false,
        }),
        listPasskeys().catch(() => []),
        getUserIdentities().catch(() => []),
      ]);
      setSessions(sessionList.sessions);
      setPasskeys(passkeyList);
      setIdentities(identityList);
    } finally {
      setLoading(false);
    }
  };

  const reloadNow = useEffectEvent(reload);
  useEffect(() => {
    if (!enabled) return;
    const frame = requestAnimationFrame(() => void reloadNow());
    return () => cancelAnimationFrame(frame);
  }, [enabled, auth.isAuthenticated]);

  return { identities, loading, passkeys, reload, sessions };
}
