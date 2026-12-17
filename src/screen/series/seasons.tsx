import type { JSX } from "react";
import { cn, DEAL_ITEM, RADIUS, TONE } from "@/design/tokens";
import { Heading } from "@/screen/detail/layout";
import { DetailSection } from "@/screen/detail/theme";
import {
  type SeasonDetails,
  type SeriesDetails,
  tmdbImageSrcSet,
  tmdbImageUrl,
} from "@/lib/tmdb";
import { getSeasonCounts, getSeasonDetails } from "@/server/tmdb/client";
import { seasonHref, seriesHref } from "@/lib/site";
import { countLabel, SERIES_FALLBACK_ICON } from "./model";
import { SeriesPosterLink } from "./poster";
import { SeasonBadge } from "./episode-controls";
import { getSeriesNeighbours } from "./queries";
import { backdropAttributes } from "@/lib/backdrop-store";
import { Carousel } from "@/design/primitives/carousel";
import { MediaCard } from "@/design/primitives/media-card";
import { SkeletonBlock } from "@/design/primitives/skeleton";

type Season = SeriesDetails["seasons"][number];

type Stills = Readonly<Record<number, string | null>>;

/** The last aired episode number per season (0 when none has aired). */
type AiredThrough = Readonly<Record<number, number>>;

const POSTER_SIZES = "(min-width: 768px) 22vw, 30vw";

const STILL_WIDTHS = ["w300", "w780", "w1280", "original"] as const;

const stillSizes = (count: number) =>
  `(min-width: 1152px) ${Math.round(1152 / Math.min(count, 7))}px, (min-width: 768px) ${Math.round(100 / Math.min(count, 5))}vw, ${Math.round(100 / Math.min(count, 3))}vw`;

const RAIL_LIMIT = 24;

const seasonLabel = (season: Season) => `Season ${season.number}`;

function bestStill(season: Pick<SeasonDetails, "episodes">): string | null {
  const framed = season.episodes.filter((episode) => episode.stillPath);
  const best = [...framed].sort(
    (a, b) => b.voteAverage - a.voteAverage || a.number - b.number,
  )[0];
  return best?.stillPath ?? null;
}

const lastAired = (season: Pick<SeasonDetails, "episodes">): number => {
  const today = new Date().toISOString().slice(0, 10);
  return season.episodes
    .filter((e) => e.number >= 1 && e.airDate && e.airDate <= today)
    .reduce((last, e) => Math.max(last, e.number), 0);
};

async function readSeasons(
  seriesId: number,
  seasons: readonly Season[],
): Promise<{ aired: AiredThrough; stills: Stills }> {
  const shown = seasons.slice(0, RAIL_LIMIT);
  const found = await Promise.all(
    shown.map(async (season) => {
      const result = await getSeasonDetails(seriesId, season.number).catch(
        () => null,
      );
      if (!result?.success) return [season.number, null, 0] as const;
      return [
        season.number,
        bestStill(result.data),
        lastAired(result.data),
      ] as const;
    }),
  );
  return {
    aired: Object.fromEntries(found.map(([n, , aired]) => [n, aired])),
    stills: Object.fromEntries(found.map(([n, still]) => [n, still])),
  };
}

function SeasonCard({
  aired,
  fallback,
  season,
  seriesId,
  sizes,
  still,
}: {
  aired: number;
  fallback: string | null;
  season: Season;
  sizes: string;
  seriesId: number;
  still: string | null;
}): JSX.Element {
  const label = seasonLabel(season);
  const count =
    season.episodes > 0 ? countLabel(season.episodes, "episode") : null;

  return (
    <MediaCard
      {...backdropAttributes(still)}
      aspect="video"
      fallbackIcon={SERIES_FALLBACK_ICON}
      href={seasonHref(seriesId, season.number)}
      image={{
        sizes,
        src: tmdbImageUrl("backdrop", still ?? fallback, "original"),
        srcSet:
          tmdbImageSrcSet("backdrop", still ?? fallback, STILL_WIDTHS) ??
          undefined,
      }}
      label={count ? `${label}, ${count}` : label}
      overlay={
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-surface/20"
            data-slot="dim"
          />
          <SeasonBadge last={aired} season={season.number} />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-linear-to-t from-surface/80 via-surface/40 to-transparent p-2.5 pt-8 text-left">
            <span className="text-footnote font-semibold text-content tabular-nums">
              {label}
            </span>
            {count ? (
              <span className="text-caption text-content/80 tabular-nums">
                {count}
              </span>
            ) : null}
          </div>
        </>
      }
      radius={RADIUS.card}
      tooltip={label}
    />
  );
}

const CENTERED = "justify-center-safe";

function SeasonCarousel({
  aired,
  part,
  seasons,
  series,
  stills,
  title,
}: {
  aired: AiredThrough;
  part: string;
  seasons: readonly Season[];
  series: Pick<SeriesDetails, "backdropPath" | "id">;
  stills: Stills;
  title: string;
}): JSX.Element {
  return (
    <Carousel
      arrowClassName={TONE.arrows}
      className={CENTERED}
      deal="season"
      itemClassName={DEAL_ITEM}
      label={title}
      part={part}
    >
      {seasons.map((season) => (
        <SeasonCard
          aired={aired[season.number] ?? 0}
          fallback={series.backdropPath}
          key={season.id}
          season={season}
          seriesId={series.id}
          sizes={stillSizes(seasons.length)}
          still={stills[season.number] ?? null}
        />
      ))}
    </Carousel>
  );
}

export async function SeasonRail({
  part = "still",
  seasons,
  series,
}: {
  /** The name the page's choreography knows the cards by. */
  part?: string;
  seasons: readonly Season[];
  series: Pick<SeriesDetails, "backdropPath" | "id">;
}): Promise<JSX.Element | null> {
  if (seasons.length === 0) return null;
  const { aired, stills } = await readSeasons(series.id, seasons);

  return (
    <div className="w-full">
      <SeasonCarousel
        aired={aired}
        part={part}
        seasons={seasons.slice(0, RAIL_LIMIT)}
        series={series}
        stills={stills}
        title="Seasons"
      />
    </div>
  );
}

export function SeasonRailSkeleton({ count }: { count: number }): JSX.Element {
  return (
    <div aria-hidden="true" className="deal-season w-full">
      <div className={cn("deal-row flex overflow-hidden", CENTERED)}>
        {Array.from({ length: Math.min(count, RAIL_LIMIT) }, (_, index) => (
          <div className={DEAL_ITEM} key={index}>
            <SkeletonBlock className="aspect-video w-full rounded-card" />
          </div>
        ))}
      </div>
    </div>
  );
}

interface RowSeries {
  firstAirYear?: number | null;
  id: number;
  posterPath: string | null;
  releaseYear?: number | null;
  title: string;
}

function SeriesPosterRow({
  entries,
  seasons,
  title,
}: {
  entries: readonly RowSeries[];
  seasons: Readonly<Record<number, number>>;
  title: string;
}): JSX.Element {
  return (
    <DetailSection className="flex w-full flex-col" cue="row">
      <Heading title={title} />
      <Carousel
        arrowClassName={TONE.arrows}
        deal="poster"
        itemClassName={DEAL_ITEM}
        label={title}
        part="slide"
      >
        {entries.map((entry) => (
          <SeriesPosterLink
            href={seriesHref(entry.id)}
            key={entry.id}
            radius={RADIUS.card}
            seasons={seasons[entry.id] ?? null}
            series={{
              id: entry.id,
              posterPath: entry.posterPath,
              title: entry.title,
              year: entry.firstAirYear ?? entry.releaseYear ?? null,
            }}
            sizes={POSTER_SIZES}
          />
        ))}
      </Carousel>
    </DetailSection>
  );
}

export async function SeriesNeighbourRows({
  recommendations,
  series,
}: {
  recommendations: SeriesDetails["recommendations"];
  series: SeriesDetails;
}): Promise<JSX.Element | null> {
  const similar = recommendations.filter((entry) => entry.posterPath);
  const [{ creator, star }, counts] = await Promise.all([
    getSeriesNeighbours(series),
    getSeasonCounts(similar.map((entry) => entry.id)),
  ]);
  if (!creator && !star && similar.length === 0) return null;

  return (
    <>
      {creator ? (
        <SeriesPosterRow
          entries={creator.films}
          seasons={creator.seasons}
          title={`More from ${creator.names.join(" & ")}`}
        />
      ) : null}
      {star ? (
        <SeriesPosterRow
          entries={star.films}
          seasons={star.seasons}
          title={`More with ${star.names.join(" & ")}`}
        />
      ) : null}
      {similar.length > 0 ? (
        <SeriesPosterRow
          entries={similar}
          seasons={counts}
          title="More like this"
        />
      ) : null}
    </>
  );
}
