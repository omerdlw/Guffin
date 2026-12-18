import type { CSSProperties, JSX, ReactNode } from "react";
import { cn, RADIUS } from "@/design/tokens";
import { AccountHeading } from "@/social/account/overview";
import { AccountPart } from "@/social/account/theme";
import { RatingStars, Star } from "@/social/reviews/rating";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { formatDay, formatWhole, pluralize } from "@/lib/format";
import { seriesHref } from "@/lib/site";
import { Icon } from "@/design/primitives/icon";
import { Link } from "@/design/primitives/button";
import { MediaCard, MoviePosterLink } from "@/design/primitives/media-card";
import {
  hasYearStats,
  MONTHS,
  type StatsTitle,
  type Tally,
  WEEKDAY_NAMES,
  type YearStats,
} from "./model";

const POSTER_SIZES = "(min-width: 768px) 15vw, 30vw";

const SHELF = "grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3";

function Section({
  children,
  className,
  name,
}: {
  children: ReactNode;
  className?: string;
  name: string;
}): JSX.Element {
  return (
    <section
      className={cn("flex w-full min-w-0 flex-col", className)}
      data-section={name}
    >
      {children}
    </section>
  );
}

function YearStep({
  direction,
  href,
}: {
  direction: "next" | "previous";
  href: string | null;
}): JSX.Element {
  const next = direction === "next";
  const label = next ? "Next year" : "Previous year";
  const icon = next
    ? "solar:alt-arrow-right-linear"
    : "solar:alt-arrow-left-linear";
  if (!href) {
    return (
      <span
        aria-hidden="true"
        className="center size-control-sm rounded-full text-content-quaternary opacity-40"
      >
        <Icon icon={icon} size={16} />
      </span>
    );
  }
  return (
    <Link
      aria-label={label}
      className="liquid-touch center size-control-sm rounded-full text-content-tertiary hover:bg-fill hover:text-content"
      href={href}
      prefetch={false}
      replace
    >
      <Icon icon={icon} size={16} />
    </Link>
  );
}

function Header({
  next,
  previous,
  stats,
}: {
  next: string | null;
  previous: string | null;
  stats: YearStats;
}): JSX.Element {
  const parts = [
    pluralize(stats.uniqueFilms, "film"),
    stats.rewatches
      ? pluralize(stats.rewatches, "rewatch", "rewatches")
      : null,
    stats.series ? pluralize(stats.series, "series", "series") : null,
  ].filter((part): part is string => Boolean(part));

  return (
    <header className="flex flex-col gap-2" data-part="header">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-baseline gap-2 font-zuume text-figure uppercase">
          <span className="text-content tabular-nums">{stats.year}</span>
          <span className="text-content-quaternary">in review</span>
        </h2>
        <div className="flex gap-1">
          <YearStep direction="previous" href={previous} />
          <YearStep direction="next" href={next} />
        </div>
      </div>
      {hasYearStats(stats) ? (
        <p className="text-footnote text-content-tertiary tabular-nums">
          {parts.join(" · ")}
        </p>
      ) : null}
    </header>
  );
}

function Figure({
  index,
  label,
  note,
  value,
}: {
  index: number;
  label: string;
  note?: string | null;
  value: string;
}): JSX.Element {
  return (
    <AccountPart
      as="li"
      className="flex min-w-0 flex-col gap-1 rounded-card bg-fill p-4"
      index={index}
      name="stat"
    >
      <span className="font-zuume text-figure leading-none text-content tabular-nums">
        {value}
      </span>
      <span className="text-footnote text-content-secondary">{label}</span>
      {note ? (
        <span className="text-caption text-content-tertiary">{note}</span>
      ) : null}
    </AccountPart>
  );
}

function Figures({ stats }: { stats: YearStats }): JSX.Element {
  const hours = Math.round(stats.minutes.total / 60);
  const partial =
    stats.minutes.known > 0 && stats.minutes.known < stats.films
      ? `From ${formatWhole(stats.minutes.known)} of ${formatWhole(stats.films)} entries`
      : null;
  return (
    <Section name="stats">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <Figure
          index={0}
          label={stats.films === 1 ? "Film watched" : "Films watched"}
          note={
            stats.films > stats.uniqueFilms
              ? `${formatWhole(stats.uniqueFilms)} different`
              : null
          }
          value={formatWhole(stats.films)}
        />
        <Figure
          index={1}
          label={hours === 1 ? "Hour of film" : "Hours of film"}
          note={partial}
          value={stats.minutes.known > 0 ? formatWhole(hours) : "–"}
        />
        <Figure
          index={2}
          label={stats.episodes === 1 ? "Episode" : "Episodes"}
          note={
            stats.series
              ? `Across ${pluralize(stats.series, "series", "series")}`
              : null
          }
          value={formatWhole(stats.episodes)}
        />
        <Figure
          index={3}
          label={stats.reviews === 1 ? "Review written" : "Reviews written"}
          value={formatWhole(stats.reviews)}
        />
      </ul>
    </Section>
  );
}

function Months({ stats }: { stats: YearStats }): JSX.Element {
  const peak = Math.max(
    1,
    ...stats.months.map((month) => month.films + month.episodes),
  );
  return (
    <Section name="activity">
      <AccountHeading
        aside={stats.episodes > 0 ? "Films and episodes" : undefined}
        title="Month by month"
      />
      <figure
        aria-label="Films and episodes logged each month"
        className="flex flex-col gap-2"
      >
        <ol className="flex h-40 items-end gap-1 sm:gap-2">
          {stats.months.map((month, index) => {
            const total = month.films + month.episodes;
            return (
              <li
                className="flex h-full flex-1 flex-col justify-end gap-0.5"
                key={MONTHS[index]}
                title={`${MONTHS[index]}: ${pluralize(month.films, "film")}, ${pluralize(month.episodes, "episode")}`}
              >
                {month.episodes > 0 ? (
                  <span
                    className="origin-bottom rounded-t-mark bg-accent"
                    data-part="bar"
                    style={
                      {
                        "--i": index,
                        height: `${(month.episodes / peak) * 100}%`,
                      } as CSSProperties
                    }
                  />
                ) : null}
                <span
                  className={cn(
                    "origin-bottom",
                    month.episodes > 0 ? "" : "rounded-t-mark",
                    total > 0 ? "bg-watched" : "bg-fill",
                  )}
                  data-part="bar"
                  style={
                    {
                      "--i": index,
                      height:
                        total > 0
                          ? `${(month.films / peak) * 100}%`
                          : "0.25rem",
                    } as CSSProperties
                  }
                />
              </li>
            );
          })}
        </ol>
        <ol
          aria-hidden="true"
          className="flex gap-1 text-caption text-content-tertiary sm:gap-2"
        >
          {MONTHS.map((month) => (
            <li className="flex-1 text-center" key={month}>
              {month.slice(0, 1)}
              <span className="hidden sm:inline">{month.slice(1)}</span>
            </li>
          ))}
        </ol>
      </figure>
    </Section>
  );
}

function Tallies({
  items,
  name,
  title,
  unit,
}: {
  items: Tally[];
  name: string;
  title: string;
  unit: string;
}): JSX.Element | null {
  if (items.length === 0) return null;
  const peak = Math.max(1, ...items.map((item) => item.count));
  return (
    <Section name={name}>
      <AccountHeading title={title} />
      <ol className="flex flex-col gap-3">
        {items.map((item, index) => (
          <AccountPart
            as="li"
            className="flex flex-col gap-1.5"
            index={index}
            key={item.label}
            name="row"
          >
            <span className="flex items-baseline justify-between gap-3 text-footnote">
              <span className="truncate text-content">{item.label}</span>
              <span className="shrink-0 text-content-tertiary tabular-nums">
                {pluralize(item.count, unit)}
              </span>
            </span>
            <span className="h-1.5 overflow-hidden rounded-full bg-fill">
              <span
                className="block h-full rounded-full bg-content-secondary"
                style={{ width: `${(item.count / peak) * 100}%` }}
              />
            </span>
          </AccountPart>
        ))}
      </ol>
    </Section>
  );
}

function Ratings({ stats }: { stats: YearStats }): JSX.Element | null {
  const rated = stats.ratings.reduce((sum, total) => sum + total, 0);
  if (rated === 0 || stats.ratingAverage === null) return null;
  const peak = Math.max(1, ...stats.ratings);
  const average = stats.ratingAverage;
  return (
    <Section name="ratings">
      <AccountHeading title="Ratings" />
      <div className="flex flex-col gap-5">
        <div className="flex items-end justify-between gap-3">
          <span className="font-zuume text-figure text-content tabular-nums">
            {average.toFixed(1)}
          </span>
          <span className="flex flex-col items-end gap-1 pb-1">
            <RatingStars rating={Math.round(average * 2) / 2} size={12} />
            <span className="text-footnote text-content-tertiary tabular-nums">
              {pluralize(rated, "film")} rated
            </span>
          </span>
        </div>
        <figure
          aria-label="How this year's ratings spread, half a star to five"
          className="flex flex-col gap-2"
        >
          <ol className="flex h-22 items-end gap-0.5">
            {stats.ratings.map((total, step) => (
              <li
                className={cn(
                  "flex-1 origin-bottom rounded-t-mark",
                  total > 0 ? "bg-rated" : "bg-fill",
                )}
                data-part="bar"
                key={step}
                style={
                  {
                    "--i": step,
                    height: `${Math.max(6, (total / peak) * 100)}%`,
                  } as CSSProperties
                }
                title={`${(step + 1) / 2} stars: ${total}`}
              />
            ))}
          </ol>
          <span className="flex items-center justify-between">
            <Star fill={0.5} size={10} />
            <RatingStars rating={5} size={8} />
          </span>
        </figure>
      </div>
    </Section>
  );
}

function asMovie(item: StatsTitle) {
  return {
    id: item.tmdbId,
    posterPath: item.posterPath,
    title: item.title,
    year: item.year ? Number(item.year) : null,
  };
}

function TopRated({ stats }: { stats: YearStats }): JSX.Element | null {
  if (stats.topRated.length === 0) return null;
  return (
    <Section name="favorites">
      <AccountHeading title="Highest rated" />
      <ul className={SHELF}>
        {stats.topRated.map((item, index) => (
          <AccountPart
            as="li"
            className="min-w-0"
            index={index}
            key={item.tmdbId}
            name="tile"
          >
            <MoviePosterLink
              detail={`${item.rating} stars`}
              movie={asMovie(item)}
              radius={RADIUS.card}
              sizes={POSTER_SIZES}
            />
          </AccountPart>
        ))}
      </ul>
    </Section>
  );
}

function TopSeries({ stats }: { stats: YearStats }): JSX.Element | null {
  if (stats.topSeries.length === 0) return null;
  return (
    <Section name="series">
      <AccountHeading title="Most watched series" />
      <ul className={SHELF}>
        {stats.topSeries.map((item, index) => {
          const label = `${item.title}, ${pluralize(item.count, "episode")}`;
          return (
            <AccountPart
              as="li"
              className="min-w-0"
              index={index}
              key={item.tmdbId}
              name="tile"
            >
              <MediaCard
                fallbackIcon="solar:tv-bold"
                href={seriesHref(item.tmdbId)}
                image={{
                  crossOrigin: "anonymous",
                  sizes: POSTER_SIZES,
                  src: tmdbImageUrl("poster", item.posterPath, "w342"),
                  srcSet:
                    tmdbImageSrcSet("poster", item.posterPath, [
                      "w185",
                      "w342",
                    ]) ?? undefined,
                }}
                label={label}
                radius={RADIUS.card}
                tooltip={label}
              />
            </AccountPart>
          );
        })}
      </ul>
    </Section>
  );
}

function Moments({ stats }: { stats: YearStats }): JSX.Element | null {
  const busiestWeekday = stats.weekdays.reduce(
    (best, total, index, all) => (total > (all[best] ?? 0) ? index : best),
    0,
  );
  const facts = [
    stats.firstFilm
      ? { label: "First film", value: stats.firstFilm.title }
      : null,
    stats.lastFilm
      ? { label: "Latest film", value: stats.lastFilm.title }
      : null,
    stats.busiestDay
      ? {
          label: "Busiest day",
          value: `${formatDay(stats.busiestDay.date)}, ${pluralize(stats.busiestDay.count, "film")}`,
        }
      : null,
    stats.films > 1
      ? {
          label: "Favourite day",
          value: `${WEEKDAY_NAMES[busiestWeekday]}s`,
        }
      : null,
    stats.decades[0]
      ? { label: "Most watched decade", value: stats.decades[0].label }
      : null,
  ].filter((fact): fact is { label: string; value: string } => fact !== null);
  if (facts.length === 0) return null;
  return (
    <Section name="watched">
      <AccountHeading title="Moments" />
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        {facts.map((fact, index) => (
          <AccountPart
            className="flex items-baseline justify-between gap-3 border-b border-border pb-3"
            index={index}
            key={fact.label}
            name="entry"
          >
            <dt className="shrink-0 text-footnote text-content-tertiary">
              {fact.label}
            </dt>
            <dd className="truncate text-right text-footnote text-content">
              {fact.value}
            </dd>
          </AccountPart>
        ))}
      </dl>
    </Section>
  );
}

export function YearInReviewView({
  empty,
  next,
  previous,
  stats,
}: {
  empty: string;
  next: string | null;
  previous: string | null;
  stats: YearStats;
}): JSX.Element {
  return (
    <div className="flex flex-col gap-10">
      <Header next={next} previous={previous} stats={stats} />
      {hasYearStats(stats) ? (
        <>
          <Figures stats={stats} />
          <Months stats={stats} />
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
            <Tallies
              items={stats.genres}
              name="lists"
              title="Top genres"
              unit="film"
            />
            <Ratings stats={stats} />
          </div>
          <TopRated stats={stats} />
          <TopSeries stats={stats} />
          <Moments stats={stats} />
        </>
      ) : (
        <p className="py-10 text-center text-body text-content-tertiary">
          {empty}
        </p>
      )}
    </div>
  );
}
