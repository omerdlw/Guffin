"use client";

import { type FormEvent, type JSX, useState } from "react";
import { useLoad } from "@omerdlw/base-framework/hooks";
import { useTask } from "@omerdlw/base-framework/notification";
import { useOpenSignIn } from "@/social/account/auth/provider";
import { useConfirm } from "@/social/confirm";
import { accountTip } from "@/design/primitives/tip";
import { formatShortDate } from "@/lib/format";
import { accountHref } from "@/lib/site";
import {
  deleteReplyAction,
  getReviewRepliesAction,
  postReplyAction,
} from "./actions";
import { MentionText } from "./controls";
import {
  getReplyValidationError,
  REPLY_MAX_LENGTH,
  type ReviewReply,
} from "./model";
import { Avatar } from "@/design/primitives/avatar";
import { Button } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";
import { Textarea } from "@/design/primitives/input";
import { DockLink } from "@/design/dock/link";
import { cn } from "@/design/tokens";
import { SURFACE_PANEL, SURFACE_TITLE } from "@/design/dock/surface";

function ReplyRow({
  canDelete,
  deleting,
  onDelete,
  reply,
}: {
  canDelete: boolean;
  deleting: boolean;
  onDelete: () => void;
  reply: ReviewReply;
}): JSX.Element {
  const profile = accountHref(reply.author.username);
  return (
    <li className="group/reply flex gap-3 px-4 py-3">
      <DockLink
        className="flex shrink-0 self-start"
        href={profile}
        {...accountTip(reply.author.username)}
      >
        <Avatar
          className="rounded-full"
          name={reply.author.displayName}
          size={28}
          src={reply.author.avatarUrl ?? undefined}
        />
      </DockLink>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-baseline gap-2">
          <DockLink
            className={cn(SURFACE_TITLE, "text-callout")}
            href={profile}
            variant="reveal"
          >
            {reply.author.displayName}
          </DockLink>
          <time
            className="text-footnote text-content-tertiary tabular-nums"
            dateTime={reply.createdAt}
          >
            {formatShortDate(reply.createdAt)}
          </time>
        </span>
        <p className="text-callout leading-6 whitespace-pre-line text-content-secondary select-text wrap-anywhere">
          <MentionText text={reply.content} />
        </p>
      </div>
      {canDelete ? (
        <Button
          aria-label="Delete this reply"
          className="self-start text-content-tertiary"
          icon
          intent="ghost"
          loading={deleting}
          size="sm"
          onClick={onDelete}
        >
          <Icon icon="solar:trash-bin-trash-bold" size={14} />
        </Button>
      ) : null}
    </li>
  );
}

function ReplyComposer({
  onPosted,
  reviewId,
  signedIn,
}: {
  onPosted: () => void;
  reviewId: string;
  signedIn: boolean;
}): JSX.Element {
  const openSignIn = useOpenSignIn();
  const [content, setContent] = useState("");
  const task = useTask({
    fallback: "Couldn't post your reply. Please try again",
    name: "ReviewReplies post",
  });
  const text = content.trim();
  const problem = getReplyValidationError(content);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!signedIn) {
      openSignIn();
      return;
    }
    if (problem || task.pending) return;
    const result = await task.run(() => postReplyAction(reviewId, text));
    if (!result) return;
    setContent("");
    onPosted();
  }

  return (
    <form
      className="flex items-end gap-2 border-t border-border p-2 pl-4"
      onSubmit={submit}
    >
      <Textarea
        appearance="bare"
        aria-label="Reply"
        className="field-sizing-content flex-1 resize-none bg-transparent py-2 text-callout text-content scrollbar-none placeholder:text-content-tertiary"
        disabled={task.pending}
        maxHeight={160}
        maxLength={REPLY_MAX_LENGTH}
        minHeight={36}
        onChange={(event) => setContent(event.target.value)}
        placeholder="Reply, or @mention someone"
        value={content}
      />
      <Button
        disabled={signedIn && Boolean(problem)}
        intent="primary"
        loading={task.pending}
        size="sm"
        type="submit"
      >
        Reply
      </Button>
    </form>
  );
}

export function ReviewReplies({
  reviewAuthorId,
  reviewId,
  viewerId,
}: {
  reviewAuthorId: string;
  reviewId: string;
  viewerId: string | null;
}): JSX.Element {
  const confirm = useConfirm();
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((current) => current + 1);
  const source = useLoad(
    `${reviewId}:${version}`,
    () => getReviewRepliesAction(reviewId),
    {
      fallback: "Couldn't load replies. Please try again",
      name: "Review replies",
      stale: true,
    },
  );
  const removal = useTask({
    fallback: "Couldn't delete this reply. Please try again",
    name: "ReviewReplies delete",
  });

  const remove = async (id: string) => {
    const sure = await confirm({
      description: "The reply is removed for good",
      title: "Delete this reply?",
    });
    if (!sure) return;
    const result = await removal.run(() => deleteReplyAction(id), { key: id });
    if (result) reload();
  };

  const replies = source.status === "ready" ? source.data.replies : [];

  return (
    <section
      aria-label="Replies"
      className={cn(SURFACE_PANEL, "flex flex-col")}
    >
      {source.status === "error" ? (
        <p className="px-4 py-3 text-footnote text-content-tertiary">
          {source.error}
        </p>
      ) : replies.length > 0 ? (
        <ul className="flex flex-col py-1">
          {replies.map((reply) => (
            <ReplyRow
              canDelete={
                viewerId !== null &&
                (reply.author.id === viewerId || reviewAuthorId === viewerId)
              }
              deleting={removal.busy(reply.id)}
              key={reply.id}
              onDelete={() => void remove(reply.id)}
              reply={reply}
            />
          ))}
        </ul>
      ) : null}
      <ReplyComposer
        onPosted={reload}
        reviewId={reviewId}
        signedIn={viewerId !== null}
      />
    </section>
  );
}
