"use client";

import type { JSX } from "react";
import { usePages } from "@omerdlw/base-framework/notification";
import { useConfirmedAction } from "@/social/confirm";
import {
  ACCOUNT_SHELF,
  ACCOUNT_SHELF_SIZES,
  cn,
  nested,
  RADIUS,
} from "@/design/tokens";
import { setFavoriteAction } from "@/social/account/actions";
import { setMovieLibraryAction } from "@/social/diary/actions";
import { loadLibraryPage } from "./actions";
import type { MovieLibraryKind } from "@/social/diary/model";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { movieHref } from "@/lib/site";
import {
  type LibraryFilters,
  type LibraryItem,
  type LibraryKind,
  type LibraryPage,
} from "./model";
import { LOAD_MORE_FAILED } from "@/social/account/model";
import { ShowMore } from "@/social/pagination";
import { Button } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";
import { MediaCard } from "@/design/primitives/media-card";
import { Tooltip } from "@/design/primitives/tooltip";
import { Toggle } from "@/design/primitives/toggle";

const REMOVE: Record<
  LibraryKind,
  { action: string; description: string; kind: MovieLibraryKind; tip: string }
> = {
  likes: {
    action: "Unlike",
    description: "It leaves your likes, and your favorites if pinned",
    kind: "liked",
    tip: "Unlike",
  },
  watched: {
    action: "Remove",
    description: "It is no longer marked as watched",
    kind: "watched",
    tip: "Remove from watched",
  },
  watchlist: {
    action: "Remove",
    description: "It leaves your watchlist",
    kind: "watchlist",
    tip: "Remove from watchlist",
  },
};

const DRAWER_PAD = 5;
const BUTTON_RADIUS = nested(RADIUS.thumb, DRAWER_PAD);

function PinButton({
  item,
  onPinned,
}: {
  item: LibraryItem;
  onPinned: (pinned: boolean) => void;
}): JSX.Element {
  const { busy, run } = useConfirmedAction({
    fallback: "Couldn't update your favorites. Please try again",
    name: "Library pin",
  });
  const next = !item.pinned;
  return (
    <Tooltip text={item.pinned ? "Unpin favorite" : "Pin to favorites"}>
      <Toggle
        aria-busy={busy || undefined}
        aria-label={
          item.pinned ? `Unpin ${item.title}` : `Pin ${item.title} to favorites`
        }
        pressed={item.pinned}
        className={cn(item.pinned && "text-rated")}
        disabled={busy}
        intent="neutral"
        style={{ borderRadius: BUTTON_RADIUS }}
        width="fill"
        onClick={() =>
          run(async () => {
            const result = await setFavoriteAction(item.tmdbId, next);
            if (result.success) onPinned(next);
            return result;
          })
        }
        size="sm"
      >
        <Icon
          icon={item.pinned ? "solar:star-bold" : "solar:star-linear"}
          size={15}
        />
      </Toggle>
    </Tooltip>
  );
}

function RemoveButton({
  item,
  kind,
  onRemoved,
}: {
  item: LibraryItem;
  kind: LibraryKind;
  onRemoved: () => void;
}): JSX.Element {
  const words = REMOVE[kind];
  const { busy, confirmThen } = useConfirmedAction({
    fallback: "Couldn't update your library. Please try again",
    name: "Library remove",
    onSuccess: onRemoved,
  });
  return (
    <Tooltip text={words.tip}>
      <Button
        aria-busy={busy || undefined}
        aria-label={`${words.tip}: ${item.title}`}
        disabled={busy}
        intent="neutral"
        style={{ borderRadius: BUTTON_RADIUS }}
        width="fill"
        onClick={() =>
          void confirmThen(
            {
              action: words.action,
              description: words.description,
              title: `${words.action} ${item.title}?`,
            },
            () => setMovieLibraryAction(item.tmdbId, words.kind, false),
          )
        }
        size="sm"
      >
        <Icon icon="solar:trash-bin-trash-bold" size={15} />
      </Button>
    </Tooltip>
  );
}

function Drawer({
  item,
  kind,
  onPinned,
  onRemoved,
}: {
  item: LibraryItem;
  kind: LibraryKind;
  onPinned: (pinned: boolean) => void;
  onRemoved: () => void;
}): JSX.Element {
  return (
    <div
      className={cn(
        "glass-lens [--glass-shadow:0_0_transparent] absolute inset-x-0 [--glass-tint:color-mix(in_srgb,var(--color-surface)_80%,transparent)] bottom-0 flex gap-1 px-1 pt-14 pb-1",
      )}
      data-glass-lazy=""
      data-glass-text=""
      data-slot="actions"
      style={{ borderRadius: RADIUS.thumb }}
    >
      {kind === "likes" ? <PinButton item={item} onPinned={onPinned} /> : null}
      <RemoveButton item={item} kind={kind} onRemoved={onRemoved} />
    </div>
  );
}

function Tile({
  item,
  kind,
  onPinned,
  onRemoved,
  owner,
}: {
  item: LibraryItem;
  kind: LibraryKind;
  onPinned: (pinned: boolean) => void;
  onRemoved: () => void;
  owner: boolean;
}): JSX.Element {
  const label = item.year ? `${item.title} (${item.year})` : item.title;
  return (
    <li
      className="group/tile relative min-w-0 hover:z-10"
      data-glass-wake={owner ? "" : undefined}
      data-part="tile"
    >
      {owner ? (
        <Drawer
          item={item}
          kind={kind}
          onPinned={onPinned}
          onRemoved={onRemoved}
        />
      ) : null}
      <MediaCard
        className="relative"
        fallbackIcon="solar:clapperboard-play-bold"
        fallbackIconSize={20}
        href={movieHref(item.tmdbId)}
        image={{
          sizes: ACCOUNT_SHELF_SIZES,
          src: tmdbImageUrl("poster", item.posterPath, "w342"),
          srcSet:
            tmdbImageSrcSet("poster", item.posterPath, ["w185", "w342"]) ??
            undefined,
        }}
        label={label}
        radius={RADIUS.thumb}
        tooltip={item.pinned ? `${label} · Favorite` : label}
      />
      {!owner && kind === "likes" && item.pinned ? (
        <span
          aria-label="Favorite"
          className="pointer-events-none absolute top-2 right-2 text-rated"
          role="img"
        >
          <Icon icon="solar:star-bold" size={15} />
        </span>
      ) : null}
    </li>
  );
}

export function LibraryShelf({
  empty,
  filters,
  isOwner,
  kind,
  page,
  username,
}: {
  empty: string;
  filters: LibraryFilters;
  isOwner: boolean;
  kind: LibraryKind;
  page: LibraryPage;
  username: string;
}): JSX.Element {
  const { drop, hasMore, items, more, pending, update } = usePages({
    fallback: LOAD_MORE_FAILED,
    initial: page,
    load: (offset) =>
      loadLibraryPage({
        filters,
        kind,
        offset: offset ?? 0,
        username,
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

  const pin = (tmdbId: number) => (pinned: boolean) =>
    update((current) =>
      current.map((item) =>
        item.tmdbId === tmdbId ? { ...item, pinned } : item,
      ),
    );
  const remove = (tmdbId: number) => () =>
    drop((item) => item.tmdbId === tmdbId);

  return (
    <div className="flex flex-col gap-8">
      <ul className={ACCOUNT_SHELF}>
        {items.map((item) => (
          <Tile
            item={item}
            key={item.tmdbId}
            kind={kind}
            onPinned={pin(item.tmdbId)}
            onRemoved={remove(item.tmdbId)}
            owner={isOwner}
          />
        ))}
      </ul>
      {hasMore ? <ShowMore onClick={more} pending={pending} /> : null}
    </div>
  );
}
