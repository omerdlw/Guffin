import "server-only";
import { Read } from "@/motion/effects/read";
import { type JSX, Suspense } from "react";
import { notFound } from "next/navigation";
import { MOVIE_HERO, RADIUS } from "@/design/tokens";
import { DetailStage, DetailViews } from "@/screen/detail/stage";
import {
  DetailCredits,
  DetailHeroFacts,
  DetailLayout,
  textFact,
} from "@/screen/detail/layout";
import {
  DetailBloom,
  DetailPart,
  DetailSection,
  DetailText,
} from "@/screen/detail/theme";
import {
  type Fact,
  formatReleaseDate,
  detailSwatch,
  titleClass,
  pickEntryBackdrop,
  pickPortrait,
  runtimeLabel,
} from "@/screen/detail/model";
import {
  type SeasonDetails,
  type SeriesDetails,
  tmdbImageSrcSet,
  tmdbImageUrl,
} from "@/lib/tmdb";
import {
  getAmbientPalette,
  getSeasonDetails,
  getSeriesDetails,
} from "@/server/tmdb/client";
import { formatDay } from "@/lib/format";
import { seriesHref } from "@/lib/site";
import { countLabel, seasonArtworkKey } from "./model";
import { SeriesPageChrome } from "./chrome";
import { SeriesBackdropHero, SeriesProjection } from "./hero";
import { SeasonRail, SeasonRailSkeleton } from "./seasons";
import { EpisodeMark } from "./episode-controls";
import { EpisodeItem } from "./episode-item";
import { SeasonLogButton } from "./log-actions";
import { SeriesLogProvider } from "./log-state";
import { backdropAttributes } from "@/lib/backdrop-store";
import { DockLink } from "@/design/dock/link";
import { MediaCard } from "@/design/primitives/media-card";

const COVER_SIZES = "(min-width: 768px) 48rem, 100vw";

const COVER_WIDTHS = ["w780", "w1280", "original"] as const;

const EPISODE_ROW =
  "relative flex w-full flex-col items-center gap-8 text-center not-first:pt-22";

const EPISODE_RULE = "absolute inset-x-0 top-0 h-px origin-left bg-border";

const EPISODE_TITLE =
  "font-zuume text-figure text-balance wrap-anywhere text-content uppercase";

const EPISODE_LINE =
  "font-sans text-caption tracking-label text-content-tertiary uppercase tabular-nums";

const EPISODE_BODY =
  "w-full font-sans text-callout text-justify text-pretty hyphens-auto text-content-secondary [text-align-last:center] sm:text-reading";

const today = () => new Date().toISOString().slice(0, 10);

const airedEpisodes = (season: SeasonDetails) =>
  season.episodes.filter(isAired).sort((a, b) => a.number - b.number);

const isAired = (episode: { airDate: string | null; number: number }) =>
  episode.number >= 1 &&
  Boolean(episode.airDate) &&
  episode.airDate! <= today();

function seasonRuntime(season: SeasonDetails): string | null {
  return runtimeLabel(
    season.episodes.reduce(
      (total, episode) => total + (episode.runtimeMinutes ?? 0),
      0,
    ),
  );
}

function seasonDescription(season: SeasonDetails): string {
  return [
    season.name,
    season.episodes.length > 0
      ? countLabel(season.episodes.length, "episode")
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function buildFacts(season: SeasonDetails): Fact[] {
  const premiered = formatReleaseDate(season.airDate);
  const runtime = seasonRuntime(season);
  const facts: (Fact | false | null | "")[] = [
    premiered && textFact("Premiered", premiered),
    season.episodes.length > 0 &&
      textFact("Episodes", String(season.episodes.length)),
    runtime && textFact("Runtime", runtime),
  ];
  return facts.filter((fact): fact is Fact => Boolean(fact));
}

function SeasonHeader({
  others,
  season,
  series,
}: {
  others: SeriesDetails["seasons"];
  season: SeasonDetails;
  series: SeriesDetails;
}): JSX.Element {
  const meta = [
    season.airYear,
    season.episodes.length > 0
      ? countLabel(season.episodes.length, "episode")
      : null,
  ]
    .filter((fact): fact is number | string => Boolean(fact))
    .map(String);

  return (
    <>
      <div className={MOVIE_HERO.head}>
        <div className={MOVIE_HERO.marquee}>
          <DetailPart as="p" className={MOVIE_HERO.kicker} name="kicker">
            <DockLink
              aria-label={`Back to ${series.title}`}
              className="ui-fade hover:opacity-80"
              href={seriesHref(series.id)}
            >
              {series.title}
            </DockLink>
          </DetailPart>
          <DetailBloom
            as="h1"
            className={titleClass(season.name)}
            part="title"
            text={season.name}
          />
        </div>
        {meta.length > 0 ? <DetailHeroFacts facts={meta} /> : null}
        {season.number >= 1 && airedEpisodes(season).length > 0 ? (
          <SeasonLogButton
            episodes={airedEpisodes(season).map((episode) => episode.number)}
            season={season.number}
          />
        ) : null}
      </div>
      {season.overview ? (
        <DetailPart as="p" className={MOVIE_HERO.synopsis} name="overview">
          <Read text={season.overview} />
        </DetailPart>
      ) : null}
      {others.length > 0 ? (
        <div className="mt-14 w-full">
          <Suspense fallback={<SeasonRailSkeleton count={others.length} />}>
            <SeasonRail seasons={others} series={series} />
          </Suspense>
        </div>
      ) : null}
      <DetailCredits facts={buildFacts(season)} />
    </>
  );
}

function SeasonEpisodes({
  episodes,
  season,
}: {
  episodes: SeasonDetails["episodes"];
  season: number;
}): JSX.Element | null {
  if (episodes.length === 0) return null;

  return (
    <DetailSection className="flex w-full flex-col" cue="shelf">
      <ol className="mx-auto flex w-full max-w-measure flex-col gap-22">
        {episodes.map((episode, index) => {
          const src = tmdbImageUrl("backdrop", episode.stillPath, "original");
          const line = [
            `Episode ${episode.number}`,
            formatDay(episode.airDate),
            runtimeLabel(episode.runtimeMinutes),
          ]
            .filter(Boolean)
            .join(", ");
          return (
            <EpisodeItem className={EPISODE_ROW} key={episode.id}>
              {index > 0 ? (
                <DetailPart className={EPISODE_RULE} name="rule" />
              ) : null}
              <DetailText
                as="h3"
                className={EPISODE_TITLE}
                part="episode"
                text={episode.name}
              />
              <DetailPart as="p" className={EPISODE_LINE} name="airing">
                {line}
              </DetailPart>
              {src ? (
                <DetailPart className="w-full" name="still">
                  <MediaCard
                    {...backdropAttributes(episode.stillPath)}
                    aspect="video"
                    framed={false}
                    image={{
                      sizes: COVER_SIZES,
                      src,
                      srcSet:
                        tmdbImageSrcSet(
                          "backdrop",
                          episode.stillPath,
                          COVER_WIDTHS,
                        ) ?? undefined,
                    }}
                    label={episode.name}
                    overlay={
                      season >= 1 && isAired(episode) ? (
                        <EpisodeMark
                          episode={episode.number}
                          name={episode.name}
                          season={season}
                        />
                      ) : null
                    }
                    radius={RADIUS.card}
                  />
                </DetailPart>
              ) : null}
              {episode.overview ? (
                <DetailPart as="p" className={EPISODE_BODY} name="prose">
                  {episode.overview}
                </DetailPart>
              ) : null}
            </EpisodeItem>
          );
        })}
      </ol>
    </DetailSection>
  );
}

function SeasonView({
  season,
  series,
}: {
  season: SeasonDetails;
  series: SeriesDetails;
}): JSX.Element {
  const backdrop = tmdbImageUrl("backdrop", series.backdropPath, "original");
  const artwork = seasonArtworkKey(series.id, season.number);
  const others = series.seasons.filter(
    (entry) => entry.number !== season.number,
  );

  return (
    <SeriesLogProvider
      series={{
        hasAired: Boolean(
          series.firstAirDate && series.firstAirDate <= today(),
        ),
        id: series.id,
        season: season.number,
        title: series.title,
      }}
    >
      <DetailStage>
        <DetailLayout
          backdrop={
            backdrop ? (
              <SeriesBackdropHero
                artwork={artwork}
                portrait={pickPortrait(series)}
                series={series}
              />
            ) : null
          }
          className="movie-page"
          header={
            <SeasonHeader others={others} season={season} series={series} />
          }
          hero
          intermission={<SeriesProjection artwork={artwork} series={series} />}
          main={
            <DetailViews
              home="overview"
              shown="overview"
              views={{
                overview: (
                  <SeasonEpisodes
                    episodes={season.episodes}
                    season={season.number}
                  />
                ),
              }}
            />
          }
          tall
          wall={null}
        />
      </DetailStage>
    </SeriesLogProvider>
  );
}

export async function SeasonPageContent({
  id,
  number,
}: {
  id: number;
  number: number;
}): Promise<JSX.Element> {
  const [seriesResult, seasonResult] = await Promise.all([
    getSeriesDetails(id),
    getSeasonDetails(id, number),
  ]);
  for (const result of [seriesResult, seasonResult]) {
    if (!result.success) {
      if (result.error.kind === "not_found") notFound();
      throw new Error(
        `Season ${number} of series ${id} is unavailable (${result.error.kind})`,
      );
    }
  }
  if (!seriesResult.success || !seasonResult.success) notFound();

  const season = seasonResult.data;
  const series: SeriesDetails = {
    ...seriesResult.data,
    backdropPath: pickEntryBackdrop(seriesResult.data),
  };
  const palette = await getAmbientPalette(
    detailSwatch(series.backdropPath, series.posterPath),
  );

  return (
    <>
      <SeriesPageChrome
        aired={season.episodes.filter(isAired).map((episode) => ({
          airDate: episode.airDate!,
          episode: episode.number,
          season: season.number,
        }))}
        artwork={seasonArtworkKey(series.id, season.number)}
        description={seasonDescription(season)}
        name={`series-${series.id}-season-${season.number}`}
        palette={palette}
        series={series}
      />
      <SeasonView season={season} series={series} />
    </>
  );
}
