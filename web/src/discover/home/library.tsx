"use client";

import type { JSX } from "react";
import { Button, DockLink, Icon, MediaCard } from "@/design";
import { RADIUS } from "@/design/tokens";
import { tmdbImageUrl } from "@/lib/tmdb";
import { useBackdropPath } from "@/screen/detail/artwork";
import { formatCompact } from "@/lib/format";
import { accountHref, titleHref, TOP_100_HREF } from "@/lib/site";
import {
  type Library,
  type SeriesProgress,
  WIDE_ITEM_CLASS,
  WIDE_SIZES,
} from "./model";
import { HomePart, HomeSection } from "./theme";
import { ChapterHead, Shelf } from "./parts";
import { PosterScrim } from "./scrim";

const TILES = [
  { key: "films", label: "Films", path: "movies" },
  { key: "series", label: "Series", path: "series" },
  { key: "watchlist", label: "Watchlist", path: "watchlist" },
  { key: "reviews", label: "Reviews", path: "reviews" },
] as const;

/** The viewer's own shelves, one tap away, or a nudge to start one. */
export function HomeLibrary({
  library,
  username,
}: {
  library: Library;
  username: string;
}): JSX.Element {
  const empty = TILES.every((tile) => library[tile.key] === 0);

  return (
    <HomeSection className="flex w-full flex-col" cue="library">
      <ChapterHead
        actions={
          empty ? (
            <Button href={TOP_100_HREF} intent="primary" shape="pill" size="sm">
              Find something to watch
            </Button>
          ) : (
            <DockLink
              className="inline-flex items-center gap-1.5"
              href={accountHref(username)}
              variant="label"
            >
              Open your profile
              <Icon icon="solar:alt-arrow-right-linear" size={14} />
            </DockLink>
          )
        }
        title="Your library"
      />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {TILES.map((tile, index) => (
          <HomePart as="li" index={index} key={tile.key} name="card">
            <DockLink
              className="flex min-w-0 flex-col gap-1.5 rounded-panel bg-fill p-5 ui-fade hover:opacity-80"
              href={`${accountHref(username)}/${tile.path}`}
            >
              <span className="font-zuume type-display-sm leading-none font-bold text-content tabular-nums">
                {formatCompact(library[tile.key])}
              </span>
              <span className="type-meta font-medium text-content-tertiary">
                {tile.label}
              </span>
            </DockLink>
          </HomePart>
        ))}
      </ul>
    </HomeSection>
  );
}

function KeepCard({ show }: { show: SeriesProgress }): JSX.Element {
  const path = useBackdropPath("series", show.id, show.backdropPath);
  const place =
    show.season !== null && show.episode !== null
      ? `S${show.season} · E${show.episode}`
      : "Pick up again";
  const share = show.aired > 0 ? Math.min(1, show.watched / show.aired) : 0;
  return (
    <MediaCard
      aspect="video"
      fallbackIcon="solar:clapperboard-play-bold"
      href={titleHref(show.media, show.id)}
      image={{
        crossOrigin: "anonymous",
        sizes: WIDE_SIZES,
        src:
          tmdbImageUrl("backdrop", path, "w780") ??
          tmdbImageUrl("poster", show.posterPath, "w342"),
      }}
      label={`${show.title}, keep watching`}
      overlay={
        <>
          <PosterScrim className="flex flex-col gap-3 p-4 pt-24">
            <h3 className="truncate font-zuume type-display-xs leading-none font-bold text-(--scrim-ink) uppercase">
              {show.title}
            </h3>
            <div className="flex flex-col gap-2">
              <span className="flex min-w-0 items-center justify-between gap-3 type-meta font-medium text-(--scrim-soft) tabular-nums">
                <span className="truncate">{place}</span>
                {show.aired > 0 ? (
                  <span className="shrink-0">
                    {show.watched}/{show.aired}
                  </span>
                ) : null}
              </span>
              {show.aired > 0 ? (
                <span
                  aria-hidden="true"
                  className="block h-1 overflow-hidden rounded-full bg-(--scrim-ink)/25"
                >
                  <span
                    className="block h-full rounded-full bg-(--scrim-ink)"
                    style={{ width: `${Math.round(share * 100)}%` }}
                  />
                </span>
              ) : null}
            </div>
          </PosterScrim>
        </>
      }
      radius={RADIUS.card}
    />
  );
}

/** Series the viewer is partway through, with where they left off. */
export function HomeContinue({
  shows,
}: {
  shows: SeriesProgress[];
}): JSX.Element | null {
  if (shows.length === 0) return null;
  return (
    <Shelf itemClassName={WIDE_ITEM_CLASS} title="Keep watching">
      {shows.map((show) => (
        <KeepCard key={show.id} show={show} />
      ))}
    </Shelf>
  );
}
