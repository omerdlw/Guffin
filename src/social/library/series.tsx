import type { JSX, ReactNode } from "react";
import { ACCOUNT_SHELF, ACCOUNT_SHELF_SIZES, RADIUS } from "@/design/tokens";
import type { Session } from "@/server/db/client";
import { formatDay, pluralize } from "@/lib/format";
import type { SearchParams } from "@/lib/http";
import { seriesHref } from "@/lib/site";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { loadAccountPage } from "@/social/account/queries";
import { REVIEW_ROW, ReviewCard, ReviewMeta } from "@/social/reviews/card";
import { isRated } from "@/social/reviews/model";
import { RatingStars } from "@/social/reviews/rating";
import { SeriesPin } from "./series-pin";
import { readSeriesSegment, type SeriesShelfKind } from "./model";
import {
  getSeriesDiary,
  getSeriesFavoriteIds,
  getSeriesProgress,
  getSeriesReviews,
  getSeriesShelf,
} from "./queries";
import { Icon } from "@/design/primitives/icon";
import { MediaCard } from "@/design/primitives/media-card";
import { ProgressRing } from "@/design/primitives/progress-ring";

const EMPTY = "py-14 text-center text-body text-content-tertiary";

interface SeriesTitle {
  posterPath: string | null;
  title: string;
  tmdbId: number;
}

export function ShelfCard({
  item,
  label = item.title,
  overlay,
  sizes = ACCOUNT_SHELF_SIZES,
}: {
  item: SeriesTitle;
  label?: string;
  overlay?: ReactNode;
  sizes?: string;
}): JSX.Element {
  return (
    <MediaCard
      fallbackIcon="solar:tv-bold"
      fallbackIconSize={20}
      href={seriesHref(item.tmdbId)}
      image={{
        sizes,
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

export function ProgressCard({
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
  const [items, pinned] = await Promise.all([
    getSeriesShelf(session, account.id, kind),
    kind === "likes"
      ? getSeriesFavoriteIds(session, account.id)
      : Promise.resolve(new Set<number>()),
  ]);
  const { empty, own } = SHELF_COPY[kind];
  return (
    <SeriesShelf
      card={
        kind === "likes"
          ? (item) => (
              <div className="relative">
                <ShelfCard
                  item={item}
                  label={
                    pinned.has(item.tmdbId)
                      ? `${item.title} · Favorite`
                      : item.title
                  }
                />
                {isOwner ? (
                  <SeriesPin
                    pinned={pinned.has(item.tmdbId)}
                    title={item.title}
                    tmdbId={item.tmdbId}
                  />
                ) : pinned.has(item.tmdbId) ? (
                  <span
                    aria-label="Favorite"
                    className="pointer-events-none absolute top-2 right-2 text-rated"
                    role="img"
                  >
                    <Icon icon="solar:star-bold" size={15} />
                  </span>
                ) : null}
              </div>
            )
          : undefined
      }
      empty={isOwner ? own : empty}
      items={items}
      kind={kind}
    />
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
  return <SeriesReviewItems rows={rows} />;
}

export function SeriesReviewItems({
  rows,
}: {
  rows: {
    content: string;
    firstAirDate: string | null;
    isSpoiler: boolean;
    posterPath: string | null;
    rating: number | string | null;
    title: string;
    tmdbId: number;
    updatedAt: string;
  }[];
}): JSX.Element {
  return (
    <ul className="flex flex-col">
      {rows.map((row) => {
        const rating = row.rating === null ? null : Number(row.rating);
        const year = row.firstAirDate?.slice(0, 4);
        const href = seriesHref(row.tmdbId);
        return (
          <li className={REVIEW_ROW} data-part="review" key={row.tmdbId}>
            <ReviewCard
              content={row.content}
              date={row.updatedAt}
              href={href}
              isSpoiler={row.isSpoiler}
              lead={
                <MediaCard
                  fallbackIcon="solar:tv-bold"
                  fallbackIconSize={16}
                  href={href}
                  image={{
                    sizes: "72px",
                    src: tmdbImageUrl("poster", row.posterPath, "w185"),
                    srcSet:
                      tmdbImageSrcSet("poster", row.posterPath, [
                        "w92",
                        "w185",
                      ]) ?? undefined,
                  }}
                  label={year ? `${row.title} (${year})` : row.title}
                  radius={RADIUS.tile}
                />
              }
              meta={year ? <ReviewMeta meta>{year}</ReviewMeta> : null}
              rating={rating}
              stars={
                isRated(rating) ? (
                  <span
                    className="inline-flex shrink-0 items-center gap-2"
                    data-part="star"
                  >
                    <RatingStars rating={rating} size={14} />
                  </span>
                ) : null
              }
              title={row.title}
            />
          </li>
        );
      })}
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
  const days = new Map<string, Map<number, typeof rows>>();
  for (const row of rows) {
    const day = days.get(row.watchedOn) ?? new Map<number, typeof rows>();
    day.set(row.tmdbId, [...(day.get(row.tmdbId) ?? []), row]);
    days.set(row.watchedOn, day);
  }

  return (
    <div className="flex flex-col gap-10">
      {[...days].map(([date, shows]) => (
        <section className="flex flex-col gap-5" key={date}>
          <h3 className="text-caption tracking-label text-content-tertiary uppercase tabular-nums">
            {formatDay(date) ?? date}
          </h3>
          <ul className="flex flex-col gap-5">
            {[...shows.values()].map((episodes) => {
              const [first] = episodes;
              const ordered = [...episodes].sort(
                (a, b) =>
                  a.seasonNumber - b.seasonNumber ||
                  a.episodeNumber - b.episodeNumber,
              );
              return (
                <li className="flex items-center gap-5" key={first.tmdbId}>
                  <Poster item={first} />
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-body font-semibold text-content">
                      {first.title}
                    </span>
                    <span className="text-caption text-content-tertiary tabular-nums">
                      {pluralize(ordered.length, "episode")}
                      {ordered.some((row) => row.isRewatch) ? " · Rewatch" : ""}
                    </span>
                    <ul className="flex flex-wrap gap-1.5">
                      {ordered.map((row) => (
                        <li
                          className="rounded-full bg-fill px-2.5 py-0.5 text-caption text-content-secondary tabular-nums"
                          key={row.id}
                        >
                          {`S${row.seasonNumber}·E${row.episodeNumber}`}
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
