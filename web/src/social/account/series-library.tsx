import type { JSX } from "react";
import { and, desc, eq, isNotNull, isNull, or, gt } from "drizzle-orm";
import { MediaCard } from "@/design";
import { ACCOUNT_SHELF, ACCOUNT_SHELF_SIZES, RADIUS } from "@/design/tokens";
import { accountSeries } from "@/server/db/schema";
import { type SearchParams, readParam } from "@/lib/http";
import { accountHref, seriesHref } from "@/lib/site";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { loadAccountPage } from "./queries";
import { SeriesProgressCard } from "./series-progress-card";
import { SeriesSegments } from "./series-segments";

const SERIES_LIMIT = 120;

export type SeriesSegment = "completed" | "watching";

export function readSeriesSegment(query: SearchParams): SeriesSegment {
  return readParam(query, "show") === "completed" ? "completed" : "watching";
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
  const started = or(
    isNotNull(accountSeries.cursorSeason),
    gt(accountSeries.rewatchCount, 0),
  );
  const rows = await session.db
    .select({
      airedTotal: accountSeries.airedTotal,
      posterPath: accountSeries.posterPath,
      title: accountSeries.title,
      tmdbId: accountSeries.tmdbId,
      watchedCount: accountSeries.watchedCount,
    })
    .from(accountSeries)
    .where(
      and(
        eq(accountSeries.accountId, account.id),
        started,
        segment === "completed"
          ? isNotNull(accountSeries.completedAt)
          : isNull(accountSeries.completedAt),
      ),
    )
    .orderBy(desc(accountSeries.lastWatchedAt))
    .limit(SERIES_LIMIT);

  const empty =
    segment === "completed"
      ? isOwner
        ? "Series you finish show up here"
        : "No completed series yet"
      : isOwner
        ? "Series you start show up here. Mark an episode as watched."
        : "No series in progress";

  return (
    <section className="flex flex-col gap-fib-5" data-section="series">
      <SeriesSegments
        base={`${accountHref(account.username)}/series`}
        segment={segment}
      />
      {rows.length === 0 ? (
        <p className="py-fib-6 text-center text-body text-content-tertiary">
          {empty}
        </p>
      ) : segment === "watching" ? (
        <ul className={ACCOUNT_SHELF}>
          {rows.map((row) => (
            <li className="min-w-0" key={row.tmdbId}>
              <SeriesProgressCard item={row} />
            </li>
          ))}
        </ul>
      ) : (
        <ul className={ACCOUNT_SHELF}>
          {rows.map((row) => (
            <li className="min-w-0" key={row.tmdbId}>
              <MediaCard
                fallbackIcon="solar:tv-bold"
                fallbackIconSize={20}
                href={seriesHref(row.tmdbId)}
                image={{
                  sizes: ACCOUNT_SHELF_SIZES,
                  src: tmdbImageUrl("poster", row.posterPath, "w342"),
                  srcSet:
                    tmdbImageSrcSet("poster", row.posterPath, [
                      "w185",
                      "w342",
                    ]) ?? undefined,
                }}
                label={row.title}
                radius={RADIUS.card}
                tooltip={row.title}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
