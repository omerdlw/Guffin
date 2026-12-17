"use client";

import { type JSX } from "react";
import { useRouter } from "next/navigation";
import {
  useDockActionClass,
  useDockActions,
  useDockRegistration,
} from "@omerdlw/base-framework/dock";
import { REGISTRY_SOURCES } from "@omerdlw/base-framework/kernel";
import { ShowMore } from "@/social/pagination";
import {
  ACCOUNT_SHELF,
  ACCOUNT_SHELF_SIZES,
  cn,
  RADIUS,
} from "@/design/tokens";
import { ListCommentAction, ListLikeButton, ListReportButton } from "./buttons";
import { listFormSurface, reviewEditorSurface } from "@/social/surfaces";
import { ReviewActions, ReviewBody } from "@/social/reviews/controls";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { formatShortDate } from "@/lib/format";
import { usePages } from "@/lib/hooks";
import { accountHref, listHref } from "@/lib/site";
import { LOAD_MORE_FAILED } from "@/social/account/model";
import { loadListEntries } from "./actions";
import {
  countTitles,
  type EntryFilters,
  LIST_KINDS,
  type ListComment,
  type ListDetail,
  type ListEntriesPage,
  type ListEntry,
} from "./model";
import { accountTip } from "@/design/primitives/tip";
import { ActionIcon, ActionLabel } from "@/design/dock/action";
import { Avatar } from "@/design/primitives/avatar";
import { Button } from "@/design/primitives/button";
import { DockAction } from "@/design/dock/surface";
import { DockLink } from "@/design/dock/link";
import { Icon } from "@/design/primitives/icon";
import { MediaCard } from "@/design/primitives/media-card";
import { useSurfacePreload } from "@/design/dock/define";
const STRONG =
  "font-medium text-content underline decoration-transparent underline-offset-2 hover:decoration-current";

interface ListOwner {
  displayName: string;
  id: string;
}

function ListAction({
  comment,
  isOwner,
  list,
  owner,
  signedIn,
  username,
}: {
  comment: string | null;
  isOwner: boolean;
  list: ListDetail;
  owner: ListOwner;
  signedIn: boolean;
  username: string;
}): JSX.Element {
  const actionClass = useDockActionClass();
  const { openSurface } = useDockActions();
  useSurfacePreload(listFormSurface);

  if (isOwner) {
    return (
      <DockAction>
        <Button
          className={actionClass({ className: "w-full" })}
          onClick={() =>
            void listFormSurface.open(openSurface, {
              data: {
                list: {
                  description: list.description,
                  id: list.id,
                  isPrivate: list.isPrivate,
                  isRanked: list.isRanked,
                  itemsCount: list.itemsCount,
                  kind: list.kind,
                  slug: list.slug,
                  title: list.title,
                },
                username,
              },
            })
          }
          type="button"
        >
          <ActionIcon icon="solar:pen-bold" />
          <ActionLabel>Edit list</ActionLabel>
        </Button>
      </DockAction>
    );
  }

  return (
    <DockAction>
      <div className="flex w-full items-center gap-2">
        <ListLikeButton
          liked={list.liked}
          likesCount={list.likesCount}
          listId={list.id}
          signedIn={signedIn}
        />
        <div className="min-w-0 flex-1">
          <ListCommentAction
            target={{ content: comment, listId: list.id, title: list.title }}
          />
        </div>
        {signedIn ? (
          <ListReportButton
            target={{ ...owner, listId: list.id, username }}
          />
        ) : null}
      </div>
    </DockAction>
  );
}

export function ListDock({
  comment,
  isOwner,
  list,
  owner,
  signedIn,
  username,
}: {
  comment: string | null;
  isOwner: boolean;
  list: ListDetail;
  owner: ListOwner;
  signedIn: boolean;
  username: string;
}): null {
  const config = {
    action: (
      <ListAction
        comment={comment}
        isOwner={isOwner}
        list={list}
        owner={owner}
        signedIn={signedIn}
        username={username}
      />
    ),
    description: [
      countTitles(list.itemsCount, list.kind),
      list.isRanked ? "Ranked" : null,
      `Updated ${formatShortDate(list.updatedAt)}`,
    ]
      .filter(Boolean)
      .join(" · "),
    icon: tmdbImageUrl("poster", list.posterPath, "w185") ?? "solar:list-bold",
    path: listHref(username, list.slug),
    title: list.title,
  };
  useDockRegistration(config, {
    priority: 270,
    source: REGISTRY_SOURCES.DYNAMIC,
  });
  return null;
}

export function ListHeader({
  list,
  username,
}: {
  list: ListDetail;
  username: string;
}): JSX.Element {
  return (
    <header className="flex flex-col gap-5" data-part="header">
      <DockLink
        className="inline-flex w-fit items-center gap-1 text-footnote font-medium text-content-tertiary hover:text-content"
        href={`${accountHref(username)}/lists${list.kind === "series" ? "?media=series" : ""}`}
      >
        <Icon icon="solar:alt-arrow-left-linear" size={13} />
        All lists
      </DockLink>
      <div className="flex min-w-0 flex-col gap-3">
        <h2 className="flex min-w-0 items-center gap-2 text-heading break-words text-content">
          {list.title}
          {list.isPrivate ? (
            <Icon
              aria-label="Private list"
              className="shrink-0 text-content-tertiary"
              icon="solar:lock-bold"
              size={16}
            />
          ) : null}
        </h2>
        {list.description ? (
          <p className="max-w-measure text-body leading-6 whitespace-pre-line text-pretty text-content-secondary">
            {list.description}
          </p>
        ) : null}
      </div>
    </header>
  );
}

function EntryTile({
  entry,
  list,
}: {
  entry: ListEntry;
  list: ListDetail;
}): JSX.Element {
  const label = entry.year ? `${entry.title} (${entry.year})` : entry.title;
  return (
    <li className="flex min-w-0 flex-col gap-2" data-part="tile">
      <MediaCard
        fallbackIcon={LIST_KINDS[list.kind].fallbackIcon}
        fallbackIconSize={20}
        href={LIST_KINDS[list.kind].href(entry.tmdbId)}
        image={{
          sizes: ACCOUNT_SHELF_SIZES,
          src: tmdbImageUrl("poster", entry.posterPath, "w342"),
          srcSet:
            tmdbImageSrcSet("poster", entry.posterPath, ["w185", "w342"]) ??
            undefined,
        }}
        label={label}
        radius={RADIUS.card}
        tooltip={label}
      />
      {list.isRanked ? (
        <span className="text-center text-footnote font-semibold text-content-tertiary tabular-nums">
          {entry.place}
        </span>
      ) : null}
    </li>
  );
}

export function ListEntries({
  empty,
  filters,
  list,
  page,
}: {
  empty: string;
  filters: EntryFilters;
  list: ListDetail;
  page: ListEntriesPage;
}): JSX.Element {
  const { hasMore, items, more, pending } = usePages({
    fallback: LOAD_MORE_FAILED,
    initial: page,
    load: (offset) =>
      loadListEntries({
        filters,
        listId: list.id,
        offset: offset ?? 0,
      }),
    name: "Profile page load",
  });

  if (items.length === 0) {
    return (
      <p className="py-14 text-center text-body text-content-tertiary">
        {empty}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <ol className={ACCOUNT_SHELF}>
        {items.map((entry) => (
          <EntryTile entry={entry} key={entry.tmdbId} list={list} />
        ))}
      </ol>
      {hasMore ? <ShowMore onClick={more} pending={pending} /> : null}
    </div>
  );
}

export function ListComments({
  comments,
  list,
  total,
  viewerId,
}: {
  comments: readonly ListComment[];
  list: ListDetail;
  total: number;
  viewerId: string | null;
}): JSX.Element {
  const router = useRouter();
  const { openSurface } = useDockActions();
  useSurfacePreload(reviewEditorSurface);

  return (
    <section className="flex flex-col gap-5" data-section="comments">
      <h3
        className="flex items-baseline gap-2 text-callout font-semibold text-content"
        data-part="heading"
      >
        Comments
        <span className="text-footnote text-content-tertiary tabular-nums">
          {total}
        </span>
      </h3>
      {comments.length === 0 ? (
        <p className="py-8 text-center text-body text-content-tertiary">
          No comments yet
        </p>
      ) : (
        <ul className="flex flex-col">
          {comments.map((comment) => {
            const profile = accountHref(comment.author.username);
            return (
              <li
                className="flex gap-3 border-t border-border py-5 first:border-t-0 first:pt-0"
                data-part="row"
                key={comment.id}
              >
                <DockLink
                  className="flex shrink-0 self-start"
                  href={profile}
                  {...accountTip(comment.author.username)}
                >
                  <Avatar
                    className="rounded-full"
                    name={comment.author.displayName}
                    size={36}
                    src={comment.author.avatarUrl ?? undefined}
                  />
                </DockLink>
                <article className="flex min-w-0 flex-1 flex-col gap-2">
                  <header className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                    <DockLink
                      className={cn(STRONG, "text-body")}
                      href={profile}
                      {...accountTip(comment.author.username)}
                    >
                      {comment.author.displayName}
                    </DockLink>
                    <time
                      className="text-footnote text-content-tertiary tabular-nums"
                      dateTime={comment.createdAt}
                    >
                      {formatShortDate(comment.createdAt)}
                    </time>
                  </header>
                  <div className="max-w-measure [&_p]:text-body [&_p]:leading-6 [&_p]:text-content-secondary">
                    <ReviewBody content={comment.content} isSpoiler={false} />
                  </div>
                  <footer className="-mb-2 -ml-2">
                    <ReviewActions
                      id={comment.id}
                      isOwner={comment.author.id === viewerId}
                      liked={comment.liked}
                      likesCount={comment.likesCount}
                      noun="comment"
                      onEdit={() =>
                        void reviewEditorSurface.open(openSurface, {
                          data: {
                            kind: "list",
                            listId: list.id,
                            onSaved: () => router.refresh(),
                            review: { content: comment.content },
                            title: list.title,
                          },
                        })
                      }
                      quietZero
                      signedIn={viewerId !== null}
                    />
                  </footer>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
