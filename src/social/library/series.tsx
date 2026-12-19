import type { JSX, ReactNode } from "react";
import { ACCOUNT_SHELF, ACCOUNT_SHELF_SIZES, RADIUS } from "@/design/tokens";
import type { Session } from "@/server/db/client";
import { formatDay, pluralize } from "@/lib/format";
import type { SearchParams } from "@/lib/http";
import { seriesHref } from "@/lib/site";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { loadAccountPage } from "@/social/account/queries";
import { accountHref } from "@/lib/site";
import { REVIEW_ROW, ReviewCard, ReviewMeta } from "@/social/reviews/card";
import { isRated } from "@/social/reviews/model";
import { RatingStars } from "@/social/reviews/rating";
import { SeriesPin } from "./series-pin";
import { SeriesReviewLike } from "./series-review-like";
import {
  isNarrowed,
  LIBRARY_SORTS,
  type LibraryFilters,
  type LibrarySort,
  readSeriesSegment,
  readSort,
  readTitleFilters,
  type SeriesShelfKind,
  type TitleFacets,
  titleFields,
  WATCHED_SORTS,
} from "./model";
import { ListsToolbar } from "./toolbar";
import {
  getSeriesDiary,
  getSeriesFavoriteIds,
  getSeriesProgress,
  getSeriesProgressFacets,
  getSeriesReviews,
  getSeriesShelf,
  getSeriesShelfFacets,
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
      radius={RADIUS.thumb}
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
  toolbar,
}: {
  card?: (item: T) => ReactNode;
  empty: string;
  items: T[];
  kind: string;
  toolbar?: ReactNode;
}): JSX.Element {
  return (
    <section className="flex flex-col gap-8" data-section={kind}>
      {toolbar}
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
  const filters = {
    ...readTitleFilters(query),
    sort: readSort(query, WATCHED_SORTS, "added_desc"),
  };
  const [items, facets] = await Promise.all([
    getSeriesProgress(session, account.id, segment, { filters }),
    getSeriesProgressFacets(session, account.id, segment),
  ]);
  const empty = isNarrowed(filters)
    ? filters.query
      ? `No series match “${filters.query}”`
      : "No series match these filters"
    : segment === "completed"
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
      toolbar={
        facets ? (
          <SeriesToolbar
            base={`${accountHref(account.username)}/series`}
            facets={facets}
            filters={filters}
            keep={segment === "completed" ? { show: "completed" } : undefined}
            sorts={WATCHED_SORTS}
          />
        ) : null
      }
    />
  );
}

function SeriesToolbar({
  base,
  facets,
  filters,
  keep,
  sorts,
}: {
  base: string;
  facets: TitleFacets;
  filters: LibraryFilters;
  keep?: Record<string, string>;
  sorts: Record<LibrarySort, string>;
}): JSX.Element {
  return (
    <ListsToolbar
      base={base}
      fields={titleFields({
        facets,
        fallback: "added_desc",
        filters,
        sort: filters.sort,
        sorts,
      })}
      keep={keep}
      label="Search series"
      placeholder="Search series"
      query={filters.query}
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
  query,
  username,
}: {
  kind: SeriesShelfKind;
  query: SearchParams;
  username: string;
}): Promise<JSX.Element | null> {
  const { account, isOwner, session, visible } =
    await loadAccountPage(username);
  if (!visible) return null;
  const filters = {
    ...readTitleFilters(query),
    sort: readSort(query, LIBRARY_SORTS, "added_desc"),
  };
  const [items, facets, pinned] = await Promise.all([
    getSeriesShelf(session, account.id, kind, filters),
    getSeriesShelfFacets(session, account.id, kind),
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
      empty={
        isNarrowed(filters)
          ? filters.query
            ? `No series match “${filters.query}”`
            : "No series match these filters"
          : isOwner
            ? own
            : empty
      }
      items={items}
      kind={kind}
      toolbar={
        facets ? (
          <SeriesToolbar
            base={`${accountHref(account.username)}/${kind}`}
            facets={facets}
            filters={filters}
            keep={{ media: "series" }}
            sorts={LIBRARY_SORTS}
          />
        ) : null
      }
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
        radius={RADIUS.thumb}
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
  viewerId,
}: SeriesListProps & { viewerId: string | null }): Promise<JSX.Element> {
  const rows = await getSeriesReviews(session, accountId, viewerId);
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
    <SeriesReviewItems
      rows={rows}
      signedIn={viewerId !== null}
      viewerId={viewerId}
    />
  );
}

export function SeriesReviewItems({
  rows,
  signedIn,
  viewerId,
}: {
  rows: {
    authorId: string;
    content: string;
    firstAirDate: string | null;
    isSpoiler: boolean;
    liked: boolean;
    likes: number;
    posterPath: string | null;
    rating: number | string | null;
    title: string;
    tmdbId: number;
    updatedAt: string;
  }[];
  signedIn: boolean;
  viewerId: string | null;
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
              actions={
                row.content.trim() ? (
                  <SeriesReviewLike
                    authorId={row.authorId}
                    isOwner={row.authorId === viewerId}
                    liked={row.liked}
                    likes={row.likes}
                    signedIn={signedIn}
                    tmdbId={row.tmdbId}
                  />
                ) : undefined
              }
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
                  radius={RADIUS.thumb}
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
