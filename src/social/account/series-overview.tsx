import type { JSX } from "react";
import { cn, RADIUS } from "@/design/tokens";
import { ACCOUNT_OVERVIEW } from "@/social/account/classes";
import type { PublicAccount } from "@/social/account/model";
import { ActivityCalendar } from "@/social/account/activity";
import {
  AccountHeading,
  Favorites,
  Ratings,
  Section,
} from "@/social/account/overview";
import type { SeriesContinuing, SeriesOverview } from "@/social/account/series";
import { ListsShelf } from "@/social/lists/shelf";
import { SeriesReviewItems, ShelfCard } from "@/social/library/series";
import { formatCompact, formatShortDate, pluralize } from "@/lib/format";
import { accountHref, seriesHref } from "@/lib/site";
import { tmdbImageUrl } from "@/lib/tmdb";
import { DockLink } from "@/design/dock/link";
import { MediaCard } from "@/design/primitives/media-card";

function Stat({ label, value }: { label: string; value: number }): JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-zuume text-figure text-content tabular-nums">
        {formatCompact(value)}
      </span>
      <span className="text-footnote text-content-tertiary">{label}</span>
    </div>
  );
}

function EpisodeBadge({
  episode,
  season,
}: {
  episode: number;
  season: number;
}): JSX.Element {
  return (
    <span
      className="glass-lens pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center px-3 py-3 text-footnote text-content-tertiary tabular-nums [--glass-shadow:0_0_transparent]"
      data-glass-text=""
    >
      {`S${season}·E${episode}`}
    </span>
  );
}

function ContinueCard({ item }: { item: SeriesContinuing }): JSX.Element {
  const total = Math.max(item.airedTotal, 0);
  const watched = Math.min(item.watchedCount, total);
  const percent = total > 0 ? Math.floor((watched / total) * 100) : 0;
  const href = seriesHref(item.tmdbId);

  return (
    <div className="flex min-w-0 gap-4" data-part="continue">
      <div className="w-16 shrink-0">
        <MediaCard
          fallbackIcon="solar:tv-bold"
          href={href}
          image={{
            sizes: "64px",
            src: tmdbImageUrl("poster", item.posterPath, "w185"),
          }}
          label={item.title}
          radius={RADIUS.thumb}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
        <DockLink
          className="truncate text-callout font-medium text-content underline decoration-transparent underline-offset-2 hover:decoration-current"
          href={href}
        >
          {item.title}
        </DockLink>
        <div className="flex items-center gap-3">
          <div
            aria-label={`${percent}% watched`}
            className="h-1 flex-1 overflow-hidden rounded-full bg-fill"
            role="img"
          >
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${percent}%` }}
            />
          </div>
          <span className="shrink-0 text-footnote text-content-tertiary tabular-nums">
            {watched}/{total}
          </span>
        </div>
        <p className="truncate text-footnote text-content-tertiary tabular-nums">
          {[
            item.season && item.episode
              ? `Last S${item.season}·E${item.episode}`
              : null,
            item.lastWatchedAt ? formatShortDate(item.lastWatchedAt) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
    </div>
  );
}

export function SeriesOverviewView({
  account,
  isOwner,
  overview,
  viewerId,
}: {
  account: PublicAccount;
  isOwner: boolean;
  overview: SeriesOverview;
  viewerId: string | null;
}): JSX.Element {
  const base = accountHref(account.username);
  const link = (path: string) => `${base}/${path}?media=series`;
  const {
    activity,
    continuing,
    favorites,
    lists,
    recent,
    reviews,
    stats,
    popular,
    summary,
    watchlist,
  } = overview;
  const rated = summary.rated > 0;
  const empty =
    stats.started === 0 &&
    recent.length === 0 &&
    favorites.length === 0 &&
    watchlist.length === 0 &&
    lists.length === 0 &&
    !rated;

  if (empty) {
    return (
      <p className="py-14 text-center text-body text-content-tertiary">
        {isOwner
          ? "Mark an episode as watched and your series overview fills in"
          : "No series activity yet"}
      </p>
    );
  }

  return (
    <div className={ACCOUNT_OVERVIEW.page}>
      {favorites.length > 0 || isOwner ? (
        <Favorites
          href={link("likes")}
          isOwner={isOwner}
          items={favorites}
          poster={(item) => (
            <ShelfCard item={item} sizes="(min-width: 1024px) 130px, 20vw" />
          )}
          title="Favorite series"
        />
      ) : null}

      <Section name="stats">
        <div className="flex flex-wrap gap-x-12 gap-y-6">
          <Stat label="Series started" value={stats.started} />
          <Stat label="Completed" value={stats.completed} />
          <Stat label="Episodes watched" value={stats.episodes} />
          <Stat label="Planned" value={stats.watchlist} />
        </div>
      </Section>

      <div className={cn(rated && ACCOUNT_OVERVIEW.split)}>
        <ActivityCalendar
          days={activity}
          heading={
            <AccountHeading
              aside={
                stats.episodesThisYear > 0
                  ? `${pluralize(stats.episodesThisYear, "episode")} this year`
                  : undefined
              }
              title="The year"
            />
          }
        />
        {rated ? <Ratings href={link("reviews")} summary={summary} /> : null}
      </div>

      {continuing.length > 0 ? (
        <Section name="continue">
          <AccountHeading
            href={`${base}/series`}
            more="All"
            title="Continue watching"
          />
          <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {continuing.map((item) => (
              <li className="min-w-0" key={item.tmdbId}>
                <ContinueCard item={item} />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {recent.length > 0 ? (
        <Section name="recent">
          <AccountHeading
            href={link("diary")}
            more="Diary"
            title="Recently watched"
          />
          <ul className={ACCOUNT_OVERVIEW.recent}>
            {recent.map((item) => (
              <li className="min-w-0" key={item.tmdbId}>
                <ShelfCard
                  item={item}
                  label={`${item.title} · S${item.season}·E${item.episode}`}
                  overlay={
                    <EpisodeBadge episode={item.episode} season={item.season} />
                  }
                />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {reviews.length > 0 ? (
        <Section name="reviews">
          <AccountHeading
            href={link("reviews")}
            more={
              summary.written > reviews.length
                ? `All ${summary.written}`
                : "All"
            }
            title="Recent reviews"
          />
          <SeriesReviewItems
            rows={reviews}
            signedIn={viewerId !== null}
            viewerId={viewerId}
          />
        </Section>
      ) : null}

      {popular.length > 0 ? (
        <Section name="popular">
          <AccountHeading
            href={link("reviews")}
            more="All"
            title="Popular reviews"
          />
          <SeriesReviewItems
            rows={popular}
            signedIn={viewerId !== null}
            viewerId={viewerId}
          />
        </Section>
      ) : null}

      {watchlist.length > 0 ? (
        <Section name="watchlist">
          <AccountHeading
            href={link("watchlist")}
            more={
              stats.watchlist > watchlist.length
                ? `All ${stats.watchlist}`
                : "All"
            }
            title="Watchlist"
          />
          <ul className={ACCOUNT_OVERVIEW.recent}>
            {watchlist.slice(0, 6).map((item) => (
              <li className="min-w-0" key={item.tmdbId}>
                <ShelfCard item={item} />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {lists.length > 0 ? (
        <Section name="lists">
          <AccountHeading href={link("lists")} more="All" title="Lists" />
          <ListsShelf
            empty={null}
            isOwner={false}
            kind="series"
            page={{ items: lists, next: null }}
            query=""
            sort="updated"
            username={account.username}
          />
        </Section>
      ) : null}
    </div>
  );
}
