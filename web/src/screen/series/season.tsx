import "server-only";
import { type JSX, Suspense } from "react";
import { notFound } from "next/navigation";
import { cn, DockLink, MediaCard } from "@/design";
import { MOVIE_HERO, PROSE_CLASS, RADIUS } from "@/design/tokens";
import { DetailStage, DetailViews } from "@/screen/detail/stage";
import { DetailCredits, DetailLayout, textFact } from "@/screen/detail/layout";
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
import { backdropAttributes } from "@/lib/backdrop-store";

const COVER_SIZES = "(min-width: 768px) 48rem, 100vw";

const COVER_WIDTHS = ["w780", "w1280", "original"] as const;

const EPISODE_TITLE =
  "font-serif type-display-xs font-semibold text-balance wrap-anywhere text-role-title uppercase sm:type-display-sm";

const EPISODE_LINE =
  "font-serif type-title tracking-label text-role-meta uppercase tabular-nums";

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
    season.airYear,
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
  ].filter((fact): fact is number | string => Boolean(fact));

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
        {meta.length > 0 ? (
          <DetailPart as="ul" className={MOVIE_HERO.facts} name="meta">
            {meta.map((fact) => (
              <li className={MOVIE_HERO.fact} key={fact}>
                {fact}
              </li>
            ))}
          </DetailPart>
        ) : null}
      </div>
      {season.overview ? (
        <DetailText
          as="p"
          className={cn(MOVIE_HERO.synopsis, MOVIE_HERO.story)}
          part="overview"
          text={season.overview}
        />
      ) : null}
      {others.length > 0 ? (
        <div className="mt-fib-6 w-full">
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
}: {
  episodes: SeasonDetails["episodes"];
}): JSX.Element | null {
  if (episodes.length === 0) return null;

  return (
    <DetailSection className="flex w-full flex-col" cue="shelf">
      <ol className="flex flex-col gap-fib-7">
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
            <DetailPart
              as="li"
              className="flex w-full flex-col items-center gap-fib-5 text-center"
              index={index}
              key={episode.id}
              name="row"
            >
              <h3 className={EPISODE_TITLE}>{episode.name}</h3>
              <p className={EPISODE_LINE}>{line}</p>
              {src ? (
                <div className="mt-fib-3 w-full max-w-article">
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
                    radius={RADIUS.card}
                  />
                </div>
              ) : null}
              {episode.overview ? (
                <p className={cn(PROSE_CLASS, "w-full text-role-copy")}>
                  {episode.overview}
                </p>
              ) : null}
            </DetailPart>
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
    <DetailStage>
      <DetailLayout
        backdrop={
          backdrop ? (
            <SeriesBackdropHero artwork={artwork} series={series} />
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
              overview: <SeasonEpisodes episodes={season.episodes} />,
            }}
          />
        }
        tall
        wall={null}
      />
    </DetailStage>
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
        artwork={seasonArtworkKey(series.id, season.number)}
        description={seasonDescription(season)}
        name={`series-${series.id}-season-${season.number}`}
        palette={palette}
        poster={season.posterPath}
        series={series}
        title={`${series.title} · ${season.name}`}
      />
      <SeasonView season={season} series={series} />
    </>
  );
}
