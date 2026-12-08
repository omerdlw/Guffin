import type { JSX } from "react";
import { Carousel, cn, MediaCard, SkeletonBlock } from "@/design";
import { DEAL_ITEM, dealFit, RADIUS, TONE } from "@/design/tokens";
import { Heading } from "@/screen/detail/layout";
import { DetailSection } from "@/screen/detail/theme";
import {
  type SeasonDetails,
  type SeriesDetails,
  tmdbImageSrcSet,
  tmdbImageUrl,
} from "@/lib/tmdb";
import { getSeasonDetails } from "@/server/tmdb/client";
import { seasonHref, seriesHref } from "@/lib/site";
import { countLabel, SERIES_FALLBACK_ICON } from "./model";
import { SeriesPosterLink } from "./poster";
import { backdropAttributes } from "@/lib/backdrop-store";

type Season = SeriesDetails["seasons"][number];

type Stills = Readonly<Record<number, string | null>>;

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

async function readSeasonStills(
  seriesId: number,
  seasons: readonly Season[],
): Promise<Stills> {
  const shown = seasons.slice(0, RAIL_LIMIT);
  const found = await Promise.all(
    shown.map(async (season) => {
      const result = await getSeasonDetails(seriesId, season.number).catch(
        () => null,
      );
      if (!result?.success) return [season.number, null] as const;
      const best = bestStill(result.data);
      return [season.number, best] as const;
    }),
  );
  return Object.fromEntries(found);
}

function SeasonCard({
  fallback,
  season,
  seriesId,
  sizes,
  still,
}: {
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
            className="pointer-events-none absolute inset-0 bg-page/20"
            data-slot="dim"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-linear-to-t from-page/80 via-page/40 to-transparent p-2.5 pt-8 text-left">
            <span className="type-meta font-semibold text-ink">{label}</span>
            {count ? (
              <span className="type-micro font-medium text-ink-plain/80 tabular-nums">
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
  seasons,
  series,
  stills,
  title,
}: {
  seasons: readonly Season[];
  series: Pick<SeriesDetails, "backdropPath" | "id">;
  stills: Stills;
  title: string;
}): JSX.Element {
  return (
    <Carousel
      arrowClassName={TONE.arrows}
      className={CENTERED}
      deal="poster"
      itemClassName={dealFit(seasons.length)}
      label={title}
      part="slide"
    >
      {seasons.map((season) => (
        <SeasonCard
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
  seasons,
  series,
}: {
  seasons: readonly Season[];
  series: Pick<SeriesDetails, "backdropPath" | "id">;
}): Promise<JSX.Element | null> {
  if (seasons.length === 0) return null;
  const stills = await readSeasonStills(series.id, seasons);

  return (
    <div className="w-full">
      <SeasonCarousel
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
    <div aria-hidden="true" className="deal-poster w-full">
      <div className={cn("deal-row flex overflow-hidden", CENTERED)}>
        {Array.from({ length: Math.min(count, RAIL_LIMIT) }, (_, index) => (
          <div className={dealFit(count)} key={index}>
            <SkeletonBlock className="aspect-video w-full rounded-card" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SeriesRecommendations({
  series,
}: {
  series: SeriesDetails["recommendations"];
}): JSX.Element | null {
  const shown = series.filter((entry) => entry.posterPath);
  if (shown.length === 0) return null;

  return (
    <DetailSection className="flex w-full flex-col" cue="row">
      <Heading title="More like this" />
      <Carousel
        arrowClassName={TONE.arrows}
        deal="poster"
        itemClassName={DEAL_ITEM}
        label="More like this"
        part="slide"
      >
        {shown.map((entry) => (
          <SeriesPosterLink
            href={seriesHref(entry.id)}
            key={entry.id}
            radius={RADIUS.card}
            series={{
              id: entry.id,
              posterPath: entry.posterPath,
              title: entry.title,
              year: entry.firstAirYear,
            }}
            sizes={POSTER_SIZES}
          />
        ))}
      </Carousel>
    </DetailSection>
  );
}
