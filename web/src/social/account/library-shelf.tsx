"use client";

import { cornerStyle } from "@/design/tokens/corner";
import type { JSX } from "react";
import { Button, cn, Icon, MediaCard, Tooltip } from "@/design";
import { useConfirmedAction } from "@/social/confirm";
import {
  FIB_SPACING,
  FLOAT,
  nested,
  ACCOUNT_SHELF,
  ACCOUNT_SHELF_SIZES,
  RADIUS,
} from "@/design/tokens";
import { setFavoriteAction } from "@/social/account/actions";
import { setMovieLibraryAction } from "@/social/diary/actions";
import { loadLibraryPage } from "./actions";
import type { MovieLibraryKind } from "@/social/diary/model";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { usePages } from "@/lib/hooks";
import { movieHref } from "@/lib/site";
import {
  type LibraryFilters,
  type LibraryItem,
  type LibraryKind,
  type LibraryPage,
  LOAD_MORE_FAILED,
} from "./model";
import { ShowMore } from "@/social/pagination";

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

const DRAWER_PAD = FIB_SPACING[1];
const BUTTON_RADIUS = nested(RADIUS.card, DRAWER_PAD);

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
      <Button
        aria-busy={busy || undefined}
        aria-label={
          item.pinned ? `Unpin ${item.title}` : `Pin ${item.title} to favorites`
        }
        aria-pressed={item.pinned}
        className={cn(item.pinned && "text-rated")}
        disabled={busy}
        intent="neutral"
        style={cornerStyle(BUTTON_RADIUS)}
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
      </Button>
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
        style={cornerStyle(BUTTON_RADIUS)}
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
        FLOAT,
        "liquid-clear absolute inset-x-0 [--liquid-tint:var(--liquid-tint-deep)] bottom-0 flex gap-fib-1 px-fib-1 pt-fib-6 pb-fib-1",
      )}
      data-glass-lazy=""
      data-slot="actions"
      style={cornerStyle(RADIUS.card)}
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
        radius={RADIUS.card}
        tooltip={item.pinned ? `${label} · Favorite` : label}
      />
      {!owner && kind === "likes" && item.pinned ? (
        <span
          aria-label="Favorite"
          className="pointer-events-none absolute top-fib-2 right-fib-2 text-rated"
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
      <p className="py-fib-6 text-center type-body text-role-note">{empty}</p>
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
    <div className="flex flex-col gap-fib-5">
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
