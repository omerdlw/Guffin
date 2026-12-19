import type { JSX } from "react";
import { cn } from "@/design/tokens";
import { ACCOUNT_OVERVIEW } from "@/social/account/classes";
import type { PublicAccount } from "@/social/account/model";
import { ActivityCalendar } from "@/social/account/activity";
import {
  AccountHeading,
  Favorites,
  Ratings,
  Section,
} from "@/social/account/overview";
import type { SeriesOverview } from "@/social/account/series";
import { ListsShelf } from "@/social/lists/shelf";
import {
  ProgressCard,
  SeriesReviewItems,
  ShelfCard,
} from "@/social/library/series";
import { formatCompact, pluralize } from "@/lib/format";
import { accountHref } from "@/lib/site";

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

export function SeriesOverviewView({
  account,
  isOwner,
  overview,
}: {
  account: PublicAccount;
  isOwner: boolean;
  overview: SeriesOverview;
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
    summary,
    top,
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
          <ul className={ACCOUNT_OVERVIEW.recent}>
            {continuing.map((item) => (
              <li className="min-w-0" key={item.tmdbId}>
                <ProgressCard item={item} />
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
          <SeriesReviewItems rows={reviews} />
        </Section>
      ) : null}

      {top.length > 0 ? (
        <Section name="top">
          <AccountHeading
            href={link("reviews")}
            more="All"
            title="Top rated reviews"
          />
          <SeriesReviewItems rows={top} />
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
