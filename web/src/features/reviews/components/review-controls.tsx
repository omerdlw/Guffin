"use client";

import { type JSX, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { globalEvents } from "@omerdlw/base-framework/events";
import { useToast } from "@omerdlw/base-framework/notification";
import {
  report,
  toUserMessage,
  UserError,
} from "@omerdlw/base-framework/utils";
import { Button, cn, Icon, useConfirmedAction } from "@/ui";
import { useOpenSignIn } from "@/features/auth/provider";
import { deleteReviewAction, setReviewLikeAction } from "../actions";
import { REVIEW_EVENTS } from "../model";

export function useLikeToggle({
  count: initialCount,
  liked: initialLiked,
  name,
  refusal,
  save,
  signedIn,
}: {
  count: number;
  liked: boolean;
  name: string;
  refusal?: string;
  save: (liked: boolean) => Promise<{ error?: string; success: boolean }>;
  signedIn: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const openSignIn = useOpenSignIn();
  const [busy, startTransition] = useTransition();
  const [seen, setSeen] = useState({
    count: initialCount,
    liked: initialLiked,
  });
  const [{ count, liked }, setState] = useState(seen);
  if (seen.count !== initialCount || seen.liked !== initialLiked) {
    const props = { count: initialCount, liked: initialLiked };
    setSeen(props);
    setState(props);
  }

  const toggle = () => {
    if (!signedIn) {
      openSignIn();
      return;
    }
    if (refusal) {
      toast(refusal);
      return;
    }
    const previous = { count, liked };
    const next = !liked;
    setState({ count: Math.max(0, count + (next ? 1 : -1)), liked: next });
    startTransition(async () => {
      try {
        const result = await save(next);
        if (!result.success) throw new UserError(result.error ?? "");
        router.refresh();
      } catch (error) {
        setState(previous);
        report(name, error);
        toast(
          toUserMessage(error, {
            fallback: "Couldn't update your like. Please try again",
          }),
        );
      }
    });
  };

  return { busy, count, liked, toggle };
}

export function ReviewBody({
  content,
  isSpoiler,
  revealShape,
}: {
  content: string;
  isSpoiler: boolean;
  revealShape?: "card" | "pill";
}): JSX.Element {
  const [revealed, setRevealed] = useState(false);

  if (isSpoiler && !revealed) {
    return (
      <Button
        className={"w-fit font-semibold"}
        intent="neutral"
        shape={revealShape}
        size="sm"
        onClick={() => setRevealed(true)}
      >
        <Icon icon="solar:eye-closed-bold" size={14} />
        Contains spoilers, show anyway
      </Button>
    );
  }

  return (
    <p className="type-body leading-6 whitespace-pre-line text-ink-body">
      {content}
    </p>
  );
}

export function ReviewActions({
  id,
  isOwner,
  noun = "review",
  liked: initialLiked,
  likesCount,
  onEdit,
  quietZero = false,
  signedIn,
}: {
  id: string;
  isOwner: boolean;
  noun?: "comment" | "review";
  quietZero?: boolean;
  onEdit?: () => void;
  liked: boolean;
  likesCount: number;
  signedIn: boolean;
}): JSX.Element {
  const router = useRouter();
  const { busy, confirmThen } = useConfirmedAction({
    fallback: "Couldn't delete this review. Please try again",
    name: "ReviewActions delete",
    onSuccess: () => {
      router.refresh();
      globalEvents.emit(REVIEW_EVENTS.CHANGE, { reason: "delete" });
    },
  });
  const likes = useLikeToggle({
    count: likesCount,
    liked: initialLiked,
    name: "ReviewActions like",
    refusal: isOwner ? `You can't like your own ${noun}` : undefined,
    save: async (next) => {
      const result = await setReviewLikeAction(id, next);
      if (result.success) {
        globalEvents.emit(REVIEW_EVENTS.CHANGE, { reason: "like" });
      }
      return result;
    },
    signedIn,
  });
  const { count, liked } = likes;
  const remove = () =>
    void confirmThen(
      {
        description: "Your review is removed for good",
        title: "Delete this review?",
      },
      () => deleteReviewAction(id),
    );

  const quiet = "text-ink-muted";

  return (
    <div className="flex items-center gap-1.5">
      <Button
        aria-pressed={liked}
        className={cn("px-2 font-semibold", liked ? "text-grade" : quiet)}
        intent="ghost"
        size="sm"
        disabled={busy || likes.busy}
        onClick={likes.toggle}
      >
        <Icon
          icon={liked ? "solar:heart-bold" : "solar:heart-linear"}
          size={14}
        />
        {quietZero && count === 0 ? null : count}
      </Button>
      {isOwner && onEdit ? (
        <Button
          aria-label="Edit this review"
          className={quiet}
          icon
          intent="ghost"
          size="sm"
          disabled={busy || likes.busy}
          onClick={onEdit}
        >
          <Icon icon="solar:pen-bold" size={14} />
        </Button>
      ) : null}
      {isOwner ? (
        <Button
          aria-label="Delete this review"
          className={quiet}
          icon
          intent="ghost"
          size="sm"
          disabled={busy || likes.busy}
          loading={busy}
          onClick={remove}
        >
          <Icon icon="solar:trash-bin-trash-bold" size={14} />
        </Button>
      ) : null}
    </div>
  );
}
