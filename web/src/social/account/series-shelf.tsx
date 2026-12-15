import type { JSX } from "react";
import { desc, eq } from "drizzle-orm";
import { ACCOUNT_SHELF, ACCOUNT_SHELF_SIZES, RADIUS } from "@/design/tokens";
import { accountSeriesLikes, accountSeriesWatchlist } from "@/server/db/schema";
import { seriesHref } from "@/lib/site";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { loadAccountPage } from "./queries";
import { MediaCard } from "@/design/primitives/media-card";

const SHELF_LIMIT = 120;

const SHELVES = {
  likes: {
    empty: "No liked series yet",
    own: "Like a series from its page and it lands here",
    table: accountSeriesLikes,
  },
  watchlist: {
    empty: "No series on the watchlist",
    own: "Add a series from its page to plan what to watch",
    table: accountSeriesWatchlist,
  },
} as const;

/** The series half of the Watchlist and Likes pages. */
export async function SeriesShelfView({
  kind,
  username,
}: {
  kind: keyof typeof SHELVES;
  username: string;
}): Promise<JSX.Element | null> {
  const { account, isOwner, session, visible } =
    await loadAccountPage(username);
  if (!visible) return null;
  const { empty, own, table } = SHELVES[kind];
  const rows = await session.db
    .select({
      posterPath: table.posterPath,
      title: table.title,
      tmdbId: table.tmdbId,
    })
    .from(table)
    .where(eq(table.accountId, account.id))
    .orderBy(desc(table.createdAt))
    .limit(SHELF_LIMIT);

  return (
    <section className="flex flex-col gap-8" data-section={kind}>
      {rows.length === 0 ? (
        <p className="py-14 text-center text-body text-content-tertiary">
          {isOwner ? own : empty}
        </p>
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
