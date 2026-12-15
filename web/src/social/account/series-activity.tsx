import type { JSX } from "react";
import { desc, eq } from "drizzle-orm";
import { RADIUS } from "@/design/tokens";
import { type Session } from "@/server/db/client";
import { accountSeriesDiary, accountSeriesReviews } from "@/server/db/schema";
import { formatDay } from "@/lib/format";
import { type SearchParams, readParam } from "@/lib/http";
import { seriesHref } from "@/lib/site";
import { tmdbImageUrl } from "@/lib/tmdb";
import { RatingStars } from "@/social/reviews/rating";
import type { Media } from "./model";
import { MediaCard } from "@/design/primitives/media-card";

const LIMIT = 100;

export function readMedia(query: SearchParams): Media {
  return readParam(query, "media") === "series" ? "series" : "movies";
}

const EMPTY = "py-14 text-center text-body text-content-tertiary";

function Poster({
  id,
  path,
  title,
}: {
  id: number;
  path: string | null;
  title: string;
}): JSX.Element {
  return (
    <div className="w-16 shrink-0">
      <MediaCard
        fallbackIcon="solar:tv-bold"
        href={seriesHref(id)}
        image={{
          sizes: "64px",
          src: tmdbImageUrl("poster", path, "w185"),
        }}
        label={title}
        radius={RADIUS.card}
        tooltip={title}
      />
    </div>
  );
}

export async function SeriesReviewsList({
  accountId,
  isOwner,
  session,
}: {
  accountId: string;
  isOwner: boolean;
  session: Session;
}): Promise<JSX.Element> {
  const rows = await session.db
    .select()
    .from(accountSeriesReviews)
    .where(eq(accountSeriesReviews.accountId, accountId))
    .orderBy(desc(accountSeriesReviews.updatedAt))
    .limit(LIMIT);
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
          <Poster id={row.tmdbId} path={row.posterPath} title={row.title} />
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
}: {
  accountId: string;
  isOwner: boolean;
  session: Session;
}): Promise<JSX.Element> {
  const rows = await session.db
    .select()
    .from(accountSeriesDiary)
    .where(eq(accountSeriesDiary.accountId, accountId))
    .orderBy(
      desc(accountSeriesDiary.watchedOn),
      desc(accountSeriesDiary.watchedAt),
    )
    .limit(LIMIT);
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
          <Poster id={row.tmdbId} path={row.posterPath} title={row.title} />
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
