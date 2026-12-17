"use client";

import type { JSX } from "react";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { ShowMore } from "@/social/pagination";
import { PosterStack } from "./popular";
import { ListPreviewTrigger } from "./preview.trigger";
import { listFormSurface } from "@/social/surfaces";
import { formatShortDate } from "@/lib/format";
import { usePages } from "@/lib/hooks";
import { LOAD_MORE_FAILED } from "@/social/account/model";
import { loadListsPage } from "./actions";
import {
  type AccountList,
  countTitles,
  LIST_KINDS,
  type ListKind,
  type ListPreviewData,
  type ListsPage,
  type ListSort,
} from "./model";
import { Icon } from "@/design/primitives/icon";
import { useSurfacePreload } from "@/design/dock/define";
import { Button } from "@/design/primitives/button";
import { cn } from "@/design/tokens";
const STRONG =
  "underline decoration-transparent underline-offset-2 hover:decoration-current";

const PILL =
  "center h-control-sm gap-2 rounded-full px-5 text-body font-medium";

function NewListCard({
  kind,
  username,
}: {
  kind: ListKind;
  username: string;
}): JSX.Element {
  const { openSurface } = useDockActions();
  useSurfacePreload(listFormSurface);
  return (
    <li className="flex min-w-0 flex-col gap-3" data-part="list">
      <Button
        className="group/new relative block w-full cursor-pointer text-left"
        onClick={() =>
          void listFormSurface.open(openSurface, {
            data: { kind, username },
          })
        }
      >
        <PosterStack
          className="ui-fade group-hover/new:opacity-80"
          paths={[]}
        />
        <span className="absolute inset-0 center text-content-tertiary group-hover/new:text-content">
          <Icon icon="solar:add-bold" size={28} />
        </span>
      </Button>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-callout font-semibold text-content">
          New list
        </span>
        <span className="text-footnote text-content-tertiary">
          {LIST_KINDS[kind].tagline}
        </span>
      </div>
    </li>
  );
}

function ListCard({
  list,
  username,
}: {
  list: AccountList;
  username: string;
}): JSX.Element {
  const preview: ListPreviewData = {
    description: list.description,
    id: list.id,
    itemsCount: list.itemsCount,
    kind: list.kind,
    likesCount: list.likesCount,
    owner: { avatarUrl: null, displayName: username, username },
    reviewsCount: list.reviewsCount,
    slug: list.slug,
    title: list.title,
  };
  return (
    <li className="flex min-w-0 flex-col gap-3" data-part="list">
      <ListPreviewTrigger
        aria-label={list.title}
        className="block w-full cursor-pointer text-left hover:opacity-80"
        data={preview}
      >
        <PosterStack paths={list.previews} />
      </ListPreviewTrigger>
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="flex min-w-0 items-center gap-2">
          <ListPreviewTrigger
            className={cn(
              STRONG,
              "cursor-pointer truncate text-left text-callout font-semibold text-content",
            )}
            data={preview}
          >
            {list.title}
          </ListPreviewTrigger>
          {list.isPrivate ? (
            <Icon
              aria-label="Private"
              className="shrink-0 text-content-tertiary"
              icon="solar:lock-bold"
              size={13}
            />
          ) : null}
        </h3>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-footnote text-content-tertiary tabular-nums">
          <span>
            {countTitles(list.itemsCount, list.kind)}
            {list.isRanked ? " · Ranked" : ""}
          </span>
          {list.likesCount > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Icon icon="solar:heart-bold" size={12} />
              {list.likesCount}
            </span>
          ) : null}
          {list.reviewsCount > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Icon icon="solar:chat-round-bold" size={12} />
              {list.reviewsCount}
            </span>
          ) : null}
          <time dateTime={list.updatedAt}>
            {formatShortDate(list.updatedAt)}
          </time>
        </p>
        {list.description ? (
          <p className="mt-1 line-clamp-2 text-body text-pretty text-content-secondary">
            {list.description}
          </p>
        ) : null}
      </div>
    </li>
  );
}

export function ListsShelf({
  empty,
  isOwner,
  kind,
  page,
  query,
  sort,
  username,
}: {
  empty: string | null;
  isOwner: boolean;
  kind: ListKind;
  page: ListsPage;
  query: string;
  sort: ListSort;
  username: string;
}): JSX.Element {
  const { hasMore, items, more, pending } = usePages({
    fallback: LOAD_MORE_FAILED,
    initial: page,
    load: (offset) =>
      loadListsPage({
        kind,
        offset: offset ?? 0,
        query,
        sort,
        username,
      }),
    name: "Profile page load",
  });

  return (
    <div className="flex flex-col gap-8">
      <ul className="grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
        {isOwner && !query ? (
          <NewListCard kind={kind} username={username} />
        ) : null}
        {items.map((list) => (
          <ListCard key={list.id} list={list} username={username} />
        ))}
      </ul>
      {empty && items.length === 0 ? (
        <p className="py-8 text-center text-body text-content-tertiary">
          {empty}
        </p>
      ) : null}
      {hasMore ? (
        <ShowMore className={PILL} onClick={more} pending={pending} />
      ) : null}
    </div>
  );
}
