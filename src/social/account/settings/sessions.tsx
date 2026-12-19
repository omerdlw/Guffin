"use client";

import { describeUserAgent } from "@/lib/device";
import { requestJson } from "@/lib/http";
import { Mark, PanelNotice, useSecurityTask } from "./panel";
import { Button } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";
import {
  SURFACE_META,
  SURFACE_STACK,
  SURFACE_PANEL,
  SURFACE_TITLE,
  SurfaceLoading,
} from "@/design/dock/surface";
import { cn } from "@/design/tokens";

export interface AuthSession {
  created_at: string | null;
  ip_address: string | null;
  is_current: boolean;
  last_seen_at: string | null;
  session_id: string;
  user_agent: string | null;
}

const DEVICE_ICONS: Readonly<Record<string, string>> = {
  mobile: "solar:smartphone-bold",
  tablet: "solar:tablet-bold",
};

const SHORT_DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
});

function describeDevice(userAgent: string | null): {
  icon: string;
  title: string;
} {
  if (!userAgent) {
    return { icon: "solar:monitor-smartphone-bold", title: "Unknown session" };
  }
  const { browser, device: label, kind } = describeUserAgent(userAgent);
  const icon =
    DEVICE_ICONS[kind] ??
    (label === "Windows" || label === "Linux"
      ? "solar:monitor-bold"
      : "solar:laptop-minimalistic-bold");
  return { icon, title: `${browser} on ${label}` };
}

function describeActivity(session: AuthSession): string {
  if (session.is_current) return "Active now";
  const value = session.last_seen_at || session.created_at;
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "Active session";

  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "Active just now";
  if (seconds < 3600)
    return `Active ${Math.max(1, Math.floor(seconds / 60))}m ago`;
  if (seconds < 86400) return `Active ${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `Active ${Math.floor(seconds / 86400)}d ago`;
  return `Active ${SHORT_DATE_FORMAT.format(date)}`;
}

function describePlace(address: string | null): string | null {
  const ip = address?.trim().replace(/^::ffff:/i, "");
  if (!ip) return null;
  if (/^[0:.]+$/.test(ip) && !/[1-9]/.test(ip)) return null;
  if (ip === "::1" || ip === "127.0.0.1" || /^(0{1,4}:){7}0{0,3}1$/.test(ip))
    return "Localhost";
  return ip;
}

function describeSignedIn(session: AuthSession): string | null {
  const date = session.created_at ? new Date(session.created_at) : null;
  return date && !Number.isNaN(date.getTime())
    ? SHORT_DATE_FORMAT.format(date)
    : null;
}

function Detail({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="flex items-baseline justify-between gap-3 text-footnote">
      <dt className="text-content-tertiary">{label}</dt>
      <dd className="min-w-0 truncate font-medium text-content-secondary">
        {value}
      </dd>
    </div>
  );
}

function SessionCard({
  busy,
  disabled,
  onRevoke,
  session,
}: {
  busy: boolean;
  disabled: boolean;
  onRevoke: () => void;
  session: AuthSession;
}) {
  const device = describeDevice(session.user_agent);
  return (
    <div
      className={cn(SURFACE_PANEL, "flex min-w-0 flex-col gap-4 p-4")}
      title={session.user_agent ?? undefined}
    >
      <div className="flex items-start justify-between gap-3">
        <Mark icon={device.icon} />
        {session.is_current ? (
          <span className="flex items-center gap-2 rounded-full bg-fill px-2.5 py-1 text-footnote font-medium text-content-secondary">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-watched"
            />
            This device
          </span>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className={cn(SURFACE_TITLE, "truncate")}>{device.title}</span>
        <span className={SURFACE_META}>{describeActivity(session)}</span>
      </div>
      <dl className="flex flex-col gap-1.5 border-t border-border pt-3">
        <Detail label="Location" value={describePlace(session.ip_address)} />
        <Detail label="Signed in" value={describeSignedIn(session)} />
      </dl>
      {session.is_current ? null : (
        <Button
          disabled={disabled}
          intent="neutral"
          loading={busy}
          onClick={onRevoke}
          width="full"
        >
          Sign out
        </Button>
      )}
    </div>
  );
}

const OTHERS = "others";

export function SessionsPanel({
  loading,
  reload,
  sessions,
}: {
  loading: boolean;
  reload: () => Promise<void>;
  sessions: AuthSession[];
}) {
  const task = useSecurityTask(reload);

  if (loading && sessions.length === 0) return <SurfaceLoading />;

  const revoke = (sessionId: string) =>
    task.run(
      () =>
        requestJson(`/api/auth/sessions/${encodeURIComponent(sessionId)}`, {
          method: "DELETE",
        }),
      {
        fallback: "Couldn't sign out that device. Please try again",
        key: sessionId,
        success: "Device signed out",
      },
    );

  const revokeOthers = () =>
    task.run(
      () => requestJson("/api/auth/sessions/others", { method: "POST" }),
      {
        fallback: "Couldn't sign out your other devices. Please try again",
        key: OTHERS,
        success: "Signed out of your other devices",
      },
    );

  return (
    <div className={SURFACE_STACK}>
      {sessions.length === 0 ? (
        <PanelNotice
          icon="solar:devices-bold"
          text="No active sessions found"
        />
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {sessions.map((session) => (
            <SessionCard
              busy={task.busy(session.session_id)}
              disabled={task.pending}
              key={session.session_id}
              onRevoke={() => revoke(session.session_id)}
              session={session}
            />
          ))}
        </div>
      )}

      {sessions.some((session) => !session.is_current) ? (
        <Button
          intent="primary"
          className="self-start"
          disabled={task.pending}
          loading={task.busy(OTHERS)}
          onClick={revokeOthers}
        >
          <Icon icon="solar:logout-3-bold" size={16} />
          Sign out all other devices
        </Button>
      ) : null}
    </div>
  );
}
