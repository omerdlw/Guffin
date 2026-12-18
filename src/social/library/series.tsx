import type { JSX, ReactNode } from "react";
import { ACCOUNT_SHELF, ACCOUNT_SHELF_SIZES, RADIUS } from "@/design/tokens";
import type { Session } from "@/server/db/client";
import { formatDay } from "@/lib/format";
import type { SearchParams } from "@/lib/http";
import { seriesHref } from "@/lib/site";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { loadAccountPage } from "@/social/account/queries";
import { RatingStars } from "@/social/reviews/rating";
import { readSeriesSegment, type SeriesShelfKind } from "./model";
import {
  getSeriesDiary,
  getSeriesProgress,
  getSeriesReviews,
  getSeriesShelf,
} from "./queries";
import { MediaCard } from "@/design/primitives/media-card";
import { ProgressRing } from "@/design/primitives/progress-ring";

const EMPTY = "py-14 text-center text-body text-content-tertiary";

interface SeriesTitle {
  posterPath: string | null;
  title: string;
  tmdbId: number;
}

function ShelfCard({
  item,
  label = item.title,
  overlay,
}: {
  item: SeriesTitle;
  label?: string;
  overlay?: ReactNode;
}): JSX.Element {
  return (
    <MediaCard
      fallbackIcon="solar:tv-bold"
      fallbackIconSize={20}
      href={seriesHref(item.tmdbId)}
      image={{
        sizes: ACCOUNT_SHELF_SIZES,
        src: tmdbImageUrl("poster", item.posterPath, "w342"),
        srcSet:
          tmdbImageSrcSet("poster", item.posterPath, ["w185", "w342"]) ??
          undefined,
      }}
      label={label}
      overlay={overlay}
      radius={RADIUS.card}
      tooltip={label}
    />
  );
}

function ProgressCard({
  item,
}: {
  item: SeriesTitle & { airedTotal: number; watchedCount: number };
}): JSX.Element {
  const total = Math.max(item.airedTotal, 0);
  const watched = Math.min(item.watchedCount, total);
  const percent = total > 0 ? Math.floor((watched / total) * 100) : 0;

  return (
    <ShelfCard
      item={item}
      label={`${item.title} · ${percent}%`}
      overlay={
        <span
          aria-label={`${percent}% watched`}
          className="glass-lens pointer-events-none absolute top-2 left-2 flex h-8 items-center gap-1.5 rounded-full pr-2.5 pl-2 text-content"
          data-glass-lazy=""
          role="img"
        >
          <ProgressRing size={18} value={percent} />
          <span className="text-footnote tabular-nums">{percent}%</span>
        </span>
      }
    />
  );
}

function SeriesShelf<T extends SeriesTitle>({
  card = (item) => <ShelfCard item={item} />,
  empty,
  items,
  kind,
}: {
  card?: (item: T) => ReactNode;
  empty: string;
  items: T[];
  kind: string;
}): JSX.Element {
  return (
    <section className="flex flex-col gap-8" data-section={kind}>
      {items.length === 0 ? (
        <p className={EMPTY}>{empty}</p>
      ) : (
        <ul className={ACCOUNT_SHELF}>
          {items.map((item) => (
            <li className="min-w-0" key={item.tmdbId}>
              {card(item)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export async function SeriesLibraryView({
  query,
  username,
}: {
  query: SearchParams;
  username: string;
}): Promise<JSX.Element | null> {
  const { account, isOwner, session, visible } =
    await loadAccountPage(username);
  if (!visible) return null;
  const segment = readSeriesSegment(query);
  const items = await getSeriesProgress(session, account.id, segment);
  const empty =
    segment === "completed"
      ? isOwner
        ? "Series you finish show up here"
        : "No completed series yet"
      : isOwner
        ? "Series you start show up here. Mark an episode as watched."
        : "No series in progress";

  return (
    <SeriesShelf
      card={
        segment === "watching"
          ? (item) => <ProgressCard item={item} />
          : undefined
      }
      empty={empty}
      items={items}
      kind="series"
    />
  );
}

const SHELF_COPY: Record<SeriesShelfKind, { empty: string; own: string }> = {
  likes: {
    empty: "No liked series yet",
    own: "Like a series from its page and it lands here",
  },
  watchlist: {
    empty: "No series on the watchlist",
    own: "Add a series from its page to plan what to watch",
  },
};

export async function SeriesShelfView({
  kind,
  username,
}: {
  kind: SeriesShelfKind;
  username: string;
}): Promise<JSX.Element | null> {
  const { account, isOwner, session, visible } =
    await loadAccountPage(username);
  if (!visible) return null;
  const items = await getSeriesShelf(session, account.id, kind);
  const { empty, own } = SHELF_COPY[kind];
  return (
    <SeriesShelf empty={isOwner ? own : empty} items={items} kind={kind} />
  );
}

function Poster({ item }: { item: SeriesTitle }): JSX.Element {
  return (
    <div className="w-16 shrink-0">
      <MediaCard
        fallbackIcon="solar:tv-bold"
        href={seriesHref(item.tmdbId)}
        image={{
          sizes: "64px",
          src: tmdbImageUrl("poster", item.posterPath, "w185"),
        }}
        label={item.title}
        radius={RADIUS.card}
        tooltip={item.title}
      />
    </div>
  );
}

interface SeriesListProps {
  accountId: string;
  isOwner: boolean;
  session: Session;
}

export async function SeriesReviewsList({
  accountId,
  isOwner,
  session,
}: SeriesListProps): Promise<JSX.Element> {
  const rows = await getSeriesReviews(session, accountId);
  if (rows.length === 0) {
    return (
      <p className={EMPTY}>
        {isOwner
          ? "Rate or review a series from its page and it shows up here"
          : "No series reviews yet"}
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-8">
      {rows.map((row) => (
        <li className="flex gap-5" data-part="review" key={row.tmdbId}>
          <Poster item={row} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-body font-semibold text-content">
              {row.title}
            </span>
            {row.rating === null ? null : (
              <span className="inline-flex self-start" data-part="star">
                <RatingStars rating={Number(row.rating)} size={13} />
              </span>
            )}
            {row.content.trim() ? (
              <p
                className={
                  row.isSpoiler
                    ? "text-body text-content-tertiary italic"
                    : "text-body text-content-secondary"
                }
              >
                {row.isSpoiler ? "Contains spoilers" : row.content}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

export async function SeriesDiaryList({
  accountId,
  isOwner,
  session,
}: SeriesListProps): Promise<JSX.Element> {
  const rows = await getSeriesDiary(session, accountId);
  if (rows.length === 0) {
    return (
      <p className={EMPTY}>
        {isOwner
          ? "Mark episodes watched with a date to start your series diary"
          : "Nothing in the series diary yet"}
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-5">
      {rows.map((row) => (
        <li className="flex items-center gap-5" key={row.id}>
          <Poster item={row} />
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-body font-semibold text-content">
              {row.title}
            </span>
            <span className="text-caption text-content-tertiary tabular-nums">
              {`S${row.seasonNumber}·E${row.episodeNumber}`} ·{" "}
              {formatDay(row.watchedOn) ?? row.watchedOn}
              {row.isRewatch ? " · Rewatch" : ""}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
