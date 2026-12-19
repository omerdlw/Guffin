"use client";

import { type JSX, useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { globalEvents } from "@omerdlw/base-framework/events";
import { useToast } from "@omerdlw/base-framework/notification";
import {
  report,
  toUserMessage,
  UserError,
} from "@omerdlw/base-framework/utils";
import { useConfirmedAction } from "@/social/confirm";
import { useOpenSignIn } from "@/social/account/auth/provider";
import { deleteReviewAction, setReviewLikeAction } from "./actions";
import { REVIEW_EVENTS, splitMentions } from "./model";
import { createStore } from "@/lib/store";
import { useStore } from "@/lib/use-store";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { accountHref, parseReviewHref } from "@/lib/site";
import { reviewSurface } from "@/social/surfaces";
import { Button } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";
import { Toggle } from "@/design/primitives/toggle";
import { DockLink } from "@/design/dock/link";
import { cn } from "@/design/tokens";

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

export function MentionText({ text }: { text: string }): JSX.Element {
  return (
    <>
      {splitMentions(text).map((part, index) =>
        typeof part === "string" ? (
          part
        ) : (
          <DockLink
            className="font-semibold text-content"
            href={accountHref(part.username)}
            key={index}
            variant="reveal"
          >
            @{part.username}
          </DockLink>
        ),
      )}
    </>
  );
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
    <p className="text-body leading-6 whitespace-pre-line text-content-secondary">
      <MentionText text={content} />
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

  const quiet = "text-content-tertiary";
  const silent = quietZero && count === 0;

  return (
    <div className="flex items-center gap-1.5">
      <Toggle
        pressed={liked}
        className={cn(
          !silent && "px-2",
          "font-semibold",
          liked ? "text-accent" : quiet,
        )}
        icon={silent}
        intent="ghost"
        size="sm"
        disabled={busy || likes.busy}
        onClick={likes.toggle}
      >
        <Icon
          icon={liked ? "solar:heart-bold" : "solar:heart-linear"}
          size={14}
        />
        {silent ? null : count}
      </Toggle>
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

export interface ReviewsPager {
  left: number;
  loading: boolean;
  more: () => void;
  stats: { average: number | null; rated: number; total: number };
}

export function describeReviewStats({
  average,
  rated,
  total,
}: ReviewsPager["stats"]): string {
  const reviews = `${total} ${total === 1 ? "review" : "reviews"}`;
  return average === null
    ? reviews
    : `★ ${average}/5 (${rated} rated) · ${reviews}`;
}

const pagerStore = createStore<ReviewsPager | null>(null);

export function setReviewsPager(next: ReviewsPager | null): void {
  pagerStore.set(next);
}

export function useReviewsPager(): ReviewsPager | null {
  return useStore(pagerStore);
}

export function ReviewLinks(): null {
  const { openSurface } = useDockActions();
  const pathname = usePathname();

  useEffect(() => {
    const open = (href: string) => {
      const target = parseReviewHref(href);
      if (!target) return false;
      reviewSurface
        .open(openSurface, { target })
        .catch((error) => report("Review surface open", error));
      return true;
    };

    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>("a[href]")
          : null;
      if (!anchor || anchor.target === "_blank") return;
      const url = new URL(anchor.href);
      if (url.origin !== window.location.origin) return;
      if (!open(url.href)) return;
      event.preventDefault();
      event.stopPropagation();
    };

    document.addEventListener("click", onClick, { capture: true });
    return () =>
      document.removeEventListener("click", onClick, { capture: true });
  }, [openSurface]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("review")) return;
    const target = parseReviewHref(url);
    if (!target) return;
    url.searchParams.delete("review");
    window.history.replaceState(window.history.state, "", url);
    reviewSurface
      .open(openSurface, { target })
      .catch((error) => report("Review surface open", error));
  }, [openSurface, pathname]);

  return null;
}
