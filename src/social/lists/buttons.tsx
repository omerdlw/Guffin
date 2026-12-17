"use client";

import type { JSX } from "react";
import { useRouter } from "next/navigation";
import {
  useDockActionClass,
  useDockActions,
} from "@omerdlw/base-framework/dock";
import { useAuth, useOpenSignIn } from "@/social/account/auth/provider";
import { useLikeToggle } from "@/social/reviews/controls";
import type { SafetyTarget } from "@/social/safety/model";
import { reviewEditorSurface, safetySurface } from "@/social/surfaces";
import { setListLikeAction } from "./actions";
import { ActionIcon, ActionLabel } from "@/design/dock/action";
import { Button } from "@/design/primitives/button";
import { useSurfacePreload } from "@/design/dock/define";
import { Toggle } from "@/design/primitives/toggle";
interface ListCommentTarget {
  content: string | null;
  listId: string;
  title: string;
}

export function ListCommentAction({
  target,
}: {
  target: ListCommentTarget;
}): JSX.Element | null {
  const auth = useAuth();
  const router = useRouter();
  const actionClass = useDockActionClass();
  const { openSurface } = useDockActions();
  useSurfacePreload(reviewEditorSurface);
  const openSignIn = useOpenSignIn();
  if (!auth.isReady) return null;

  const editing = target.content !== null;

  const open = () => {
    if (!auth.isAuthenticated) {
      openSignIn();
      return;
    }
    void reviewEditorSurface.open(openSurface, {
      data: {
        kind: "list",
        listId: target.listId,
        onSaved: () => router.refresh(),
        review: editing ? { content: target.content ?? "" } : null,
        title: target.title,
      },
    });
  };

  return (
    <Button
      className={actionClass({ className: "w-full" })}
      onClick={open}
      type="button"
    >
      <ActionIcon icon={editing ? "solar:pen-bold" : "solar:chat-round-bold"} />
      <ActionLabel>{editing ? "Edit Comment" : "Add Comment"}</ActionLabel>
    </Button>
  );
}

export function ListLikeButton({
  liked: initialLiked,
  listId,
  likesCount,
  signedIn,
}: {
  liked: boolean;
  likesCount: number;
  listId: string;
  signedIn: boolean;
}): JSX.Element {
  const actionClass = useDockActionClass();
  const { busy, count, liked, toggle } = useLikeToggle({
    count: likesCount,
    liked: initialLiked,
    name: "ListLikeButton",
    save: (next) => setListLikeAction(listId, next),
    signedIn,
  });

  return (
    <Toggle
      aria-label={liked ? "Unlike this list" : "Like this list"}
      pressed={liked}
      className={actionClass({
        className: "w-auto shrink-0 gap-1.5 px-3.5 disabled:cursor-wait",
        isActive: liked,
      })}
      disabled={busy}
      onClick={toggle}
    >
      <ActionIcon
        className={liked ? "center text-liked" : "center"}
        icon={liked ? "solar:heart-bold" : "solar:heart-linear"}
      />
      <ActionLabel className="tabular-nums">{String(count)}</ActionLabel>
    </Toggle>
  );
}

export function ListReportButton({
  target,
}: {
  target: SafetyTarget;
}): JSX.Element {
  const actionClass = useDockActionClass();
  const { openSurface } = useDockActions();

  return (
    <Button
      aria-label="Report list"
      className={actionClass({ className: "w-auto shrink-0 px-3.5" })}
      onClick={() => void safetySurface.open(openSurface, { target })}
      type="button"
    >
      <ActionIcon className="center" icon="solar:danger-triangle-bold" />
    </Button>
  );
}
