"use client";

import { type FormEvent, type JSX, useState } from "react";
import { useRouter } from "next/navigation";
import { globalEvents } from "@omerdlw/base-framework/events";
import { useLoad } from "@omerdlw/base-framework/hooks";
import { useTask } from "@omerdlw/base-framework/notification";
import { useConfirm } from "@/social/confirm";
import { Mark } from "@/social/account/settings/panel";
import { SOCIAL_EVENTS } from "@/social/follows/model";
import { Button } from "@/design/primitives/button";
import { defineSurface } from "@/design/dock/define";
import { HighlightGroup, useHighlight } from "@/design/primitives/highlight";
import { Icon } from "@/design/primitives/icon";
import { Textarea } from "@/design/primitives/input";
import {
  GROUP_HIGHLIGHT,
  groupRowVariants,
  SURFACE_GROUP,
  SURFACE_META,
  SURFACE_PANEL,
  SURFACE_STACK,
  SURFACE_TEXT,
  SURFACE_TITLE,
  SurfaceActions,
  SurfaceLoading,
  SurfaceNote,
  SurfacePart,
  SurfaceStage,
  SurfaceSwap,
} from "@/design/dock/surface";
import { cn } from "@/design/tokens";
import {
  getSafetyStateAction,
  reportAction,
  setBlockAction,
  setMuteAction,
} from "./actions";
import {
  REPORT_DETAILS_MAX,
  REPORT_REASONS,
  type ReportReason,
  type SafetyTarget,
} from "./model";

type View = "menu" | "report" | "sent";

const SAFETY_ICON = "solar:shield-user-bold";

function subjectOf(target: SafetyTarget): string {
  if (target.reviewId) return "review";
  if (target.listId) return "list";
  return "account";
}

function Row({
  description,
  disabled,
  icon,
  id,
  loading,
  onClick,
  title,
  tone = "plain",
}: {
  description: string;
  disabled: boolean;
  icon: string;
  id: string;
  loading?: boolean;
  onClick: () => void;
  title: string;
  tone?: "danger" | "lit" | "plain";
}): JSX.Element {
  const highlight = useHighlight(id, GROUP_HIGHLIGHT);
  return (
    <Button
      className={groupRowVariants({
        action: true,
        className: "h-auto justify-start pr-4",
      })}
      disabled={disabled}
      loading={loading}
      onClick={onClick}
      {...highlight.props}
    >
      {highlight.node}
      <Mark icon={icon} tone={tone} />
      <span className={SURFACE_TEXT}>
        <span className={cn(SURFACE_TITLE, tone === "danger" && "text-danger")}>
          {title}
        </span>
        <span className={cn(SURFACE_META, "font-medium")}>{description}</span>
      </span>
    </Button>
  );
}

function Menu({
  onReport,
  target,
}: {
  onReport: () => void;
  target: SafetyTarget;
}): JSX.Element {
  const router = useRouter();
  const confirm = useConfirm();
  const [version, setVersion] = useState(0);
  const state = useLoad(
    `${target.id}:${version}`,
    () => getSafetyStateAction(target.id),
    {
      fallback: "Couldn't load this account's settings. Please try again",
      name: "Safety surface",
      stale: true,
    },
  );
  const task = useTask({
    fallback: "Couldn't finish that. Please try again",
    name: "Safety surface change",
  });

  if (state.status === "loading") return <SurfaceLoading />;
  if (state.status === "error")
    return (
      <SurfaceNote
        description={state.error}
        icon="solar:danger-bold"
        title="Couldn't load this account"
      />
    );

  const { blocked, muted } = state.data;
  const handle = `@${target.username}`;

  const settle = () => {
    setVersion((current) => current + 1);
    router.refresh();
  };

  const toggleMute = async () => {
    const result = await task.run(
      () => setMuteAction(target.id, !muted, target.username),
      {
        key: "mute",
        success: muted ? `Unmuted ${handle}` : `Muted ${handle}`,
      },
    );
    if (result) settle();
  };

  const toggleBlock = async () => {
    if (!blocked) {
      const yes = await confirm({
        action: "Block",
        description:
          "Any follow between you ends, and neither of you sees the other",
        icon: "solar:forbidden-circle-bold",
        title: `Block ${handle}?`,
      });
      if (!yes) return;
    }
    const result = await task.run(
      () => setBlockAction(target.id, !blocked, target.username),
      {
        key: "block",
        success: blocked ? `Unblocked ${handle}` : `Blocked ${handle}`,
      },
    );
    if (!result) return;
    globalEvents.emit(SOCIAL_EVENTS.FOLLOW_CHANGE, {
      followingId: target.id,
      status: null,
    });
    globalEvents.emit(SOCIAL_EVENTS.NOTIFICATION_CHANGE);
    settle();
  };

  return (
    <HighlightGroup className={SURFACE_GROUP}>
      <Row
        description={
          muted
            ? "Their posts show in your feeds again"
            : "Hide their posts and notifications; they won't know"
        }
        disabled={task.pending}
        icon={muted ? "solar:volume-loud-bold" : "solar:volume-cross-bold"}
        id="mute"
        loading={task.busy("mute")}
        onClick={() => void toggleMute()}
        title={muted ? `Unmute ${handle}` : `Mute ${handle}`}
      />
      <Row
        description={
          blocked
            ? "You can follow and see each other again"
            : "Neither of you can see or follow the other"
        }
        disabled={task.pending}
        icon={
          blocked ? "solar:shield-check-bold" : "solar:forbidden-circle-bold"
        }
        id="block"
        loading={task.busy("block")}
        onClick={() => void toggleBlock()}
        title={blocked ? `Unblock ${handle}` : `Block ${handle}`}
        tone={blocked ? "plain" : "danger"}
      />
      <Row
        description="Tell us what's wrong with this account"
        disabled={task.pending}
        icon="solar:danger-triangle-bold"
        id="report"
        onClick={onReport}
        title={`Report ${handle}`}
      />
    </HighlightGroup>
  );
}

function ReasonRow({
  checked,
  onChoose,
  reason,
}: {
  checked: boolean;
  onChoose: (reason: ReportReason) => void;
  reason: ReportReason;
}): JSX.Element {
  const { description, label } = REPORT_REASONS[reason];
  const highlight = useHighlight(reason, GROUP_HIGHLIGHT);
  return (
    <Button
      aria-pressed={checked}
      className={groupRowVariants({
        action: true,
        className: "h-auto justify-start pr-4",
      })}
      onClick={() => onChoose(reason)}
      {...highlight.props}
    >
      {highlight.node}
      <span className={cn(SURFACE_TEXT, "pl-2")}>
        <span className={SURFACE_TITLE}>{label}</span>
        <span className={cn(SURFACE_META, "font-medium")}>{description}</span>
      </span>
      <Icon
        className={cn(
          "center shrink-0",
          checked ? "text-accent" : "text-transparent",
        )}
        icon="solar:check-circle-bold"
        size={18}
      />
    </Button>
  );
}

function ReportForm({
  onSent,
  target,
}: {
  onSent: () => void;
  target: SafetyTarget;
}): JSX.Element {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const task = useTask({
    fallback: "Couldn't send your report. Please try again",
    name: "Safety surface report",
  });

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!reason || task.pending) return;
    const result = await task.run(() =>
      reportAction(target.id, {
        details,
        listId: target.listId ?? null,
        reason,
        reviewId: target.reviewId ?? null,
      }),
    );
    if (result) onSent();
  }

  return (
    <form className={SURFACE_STACK} onSubmit={send}>
      <SurfacePart name="item">
        <HighlightGroup className={SURFACE_GROUP}>
          {(Object.keys(REPORT_REASONS) as ReportReason[]).map((key) => (
            <ReasonRow
              checked={reason === key}
              key={key}
              onChoose={setReason}
              reason={key}
            />
          ))}
        </HighlightGroup>
      </SurfacePart>
      <SurfacePart className={SURFACE_PANEL} name="item">
        <Textarea
          aria-label="More about it"
          appearance="bare"
          className="w-full resize-none bg-transparent px-4 py-3 text-body leading-6 text-content-secondary placeholder:text-content-tertiary"
          disabled={task.pending}
          maxHeight={160}
          maxLength={REPORT_DETAILS_MAX}
          minHeight={72}
          onChange={(event) => setDetails(event.target.value)}
          placeholder="Anything else we should know? (optional)"
          value={details}
        />
      </SurfacePart>
      <SurfaceActions>
        <Button
          disabled={!reason || task.pending}
          intent="primary"
          loading={task.pending}
          type="submit"
        >
          Send report
        </Button>
      </SurfaceActions>
    </form>
  );
}

function SafetySurface({ target }: { target: SafetyTarget }): JSX.Element {
  const direct = subjectOf(target) !== "account";
  const [view, setView] = useState<View>(direct ? "report" : "menu");

  return (
    <SurfaceStage>
      <SurfaceSwap className={SURFACE_STACK} cue="items" id={view}>
        {view === "sent" ? (
          <SurfacePart name="note">
            <SurfaceNote
              description="We'll look into it. Mute or block them if you'd rather not see them meanwhile."
              icon="solar:shield-check-bold"
              title="Thanks for telling us"
            />
          </SurfacePart>
        ) : view === "report" ? (
          <ReportForm onSent={() => setView("sent")} target={target} />
        ) : (
          <SurfacePart name="item">
            <Menu onReport={() => setView("report")} target={target} />
          </SurfacePart>
        )}
      </SurfaceSwap>
    </SurfaceStage>
  );
}

export const safetySurface = defineSurface<{ target: SafetyTarget }>({
  component: SafetySurface,
  description: ({ target }) => `@${target.username}`,
  icon: SAFETY_ICON,
  title: ({ target }) => {
    const subject = subjectOf(target);
    return subject === "account"
      ? "Mute, block or report"
      : `Report ${subject}`;
  },
});
