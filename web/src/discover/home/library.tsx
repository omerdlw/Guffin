"use client";

import { type JSX, useSyncExternalStore } from "react";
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
import { HomeCount, HomeSection, HomeText } from "./theme";
import { Shelf } from "./parts";
import { PosterScrim } from "./scrim";

const FIGURES = [
  { key: "films", one: "film", many: "films", path: "movies" },
  { key: "series", one: "series", many: "series", path: "series" },
  { key: "watchlist", one: "to watch", many: "to watch", path: "watchlist" },
  { key: "reviews", one: "review", many: "reviews", path: "reviews" },
] as const;

const dayPart = (hour: number) =>
  hour < 5
    ? "Good evening"
    : hour < 12
      ? "Good morning"
      : hour < 18
        ? "Good afternoon"
        : "Good evening";

/** The part of day comes from the client's clock, so it waits for mount. */
const noop = () => () => {};

function useGreeting(): string | null {
  return useSyncExternalStore(
    noop,
    () => dayPart(new Date().getHours()),
    () => null,
  );
}

/** One line: who you are, and the four shelves of your library. */
export function HomeGreeting({
  library,
  name,
  username,
}: {
  library: Library;
  name: string;
  username: string;
}): JSX.Element {
  const greeting = useGreeting();
  const first = name.trim().split(/\s+/)[0] ?? name;
  const empty = FIGURES.every((figure) => library[figure.key] === 0);
  const line = `${greeting ?? "Welcome back"}, ${first}`;

  return (
    <HomeSection
      className="flex w-full flex-wrap items-baseline gap-x-8 gap-y-3"
      cue="library"
    >
      {greeting ? (
        <HomeText
          as="h2"
          className="text-heading font-semibold text-content"
          part="greet"
          text={line}
        />
      ) : (
        <h2 className="text-heading font-semibold text-content opacity-0">
          {line}
        </h2>
      )}
      {empty ? (
        <span className="flex flex-wrap items-center gap-x-4 gap-y-2 text-callout text-content-tertiary">
          Your library is empty
          <Button href={TOP_100_HREF} intent="primary" shape="pill" size="sm">
            Find something to watch
          </Button>
        </span>
      ) : (
        <ul className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-callout text-content-tertiary">
          {FIGURES.map((figure, index) => (
            <li className="flex items-center gap-2" key={figure.key}>
              {index > 0 ? <span aria-hidden="true">·</span> : null}
              <DockLink
                className="inline-flex min-h-11 items-baseline gap-1.5 py-3 hover:text-content"
                href={`${accountHref(username)}/${figure.path}`}
              >
                <HomeCount
                  className="font-semibold text-content tabular-nums"
                  format={formatCompact}
                  index={index}
                  part="figure"
                  value={library[figure.key]}
                />
                {library[figure.key] === 1 ? figure.one : figure.many}
              </DockLink>
            </li>
          ))}
          <li className="ml-2">
            <DockLink
              aria-label="Open your profile"
              className="inline-flex size-11 items-center justify-center text-content-tertiary hover:text-content"
              href={accountHref(username)}
            >
              <span className="inline-flex" data-arrow="">
                <Icon icon="solar:arrow-right-linear" size={16} />
              </span>
            </DockLink>
          </li>
        </ul>
      )}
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
            <h3 className="truncate font-zuume text-figure text-(--scrim-ink) uppercase">
              {show.title}
            </h3>
            <div className="flex flex-col gap-2">
              <span className="flex min-w-0 items-center justify-between gap-3 text-footnote font-medium text-(--scrim-soft) tabular-nums">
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
    <Shelf
      itemClassName={WIDE_ITEM_CLASS}
      label="Continue"
      title="Keep watching"
    >
      {shows.map((show) => (
        <KeepCard key={show.id} show={show} />
      ))}
    </Shelf>
  );
}
