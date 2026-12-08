import "server-only";
import { type JSX, Suspense } from "react";
import { notFound } from "next/navigation";
import { cn } from "@/design";
import { MOVIE_HERO } from "@/design/tokens";
import { DetailStage, DetailViews } from "@/screen/detail/stage";
import { DetailPeople } from "@/screen/detail/people";
import {
  DetailGallery,
  DetailGalleryWall,
  DetailVideos,
} from "@/screen/detail/gallery";
import {
  DetailCredits,
  DetailLayout,
  DetailLogo,
  namesFact,
  textFact,
} from "@/screen/detail/layout";
import { DetailCompanies } from "@/screen/detail/companies";
import { DetailBloom, DetailPart, DetailText } from "@/screen/detail/theme";
import {
  type Fact,
  formatReleaseDate,
  getGalleryImages,
  getPosterImages,
  getVideoTypes,
  detailSwatch,
  titleClass,
  pathsOf,
  pickEntryBackdrop,
  runtimeLabel,
  toFactName,
  toPersonEntries,
  uniqueById,
} from "@/screen/detail/model";
import { pickLogo, type SeriesDetails, tmdbImageUrl } from "@/lib/tmdb";
import { getAmbientPalette, getSeriesDetails } from "@/server/tmdb/client";
import {
  airSpan,
  countLabel,
  seriesCertification,
  seriesArtworkKey,
  seriesDescription,
  seriesStatusFact,
} from "./model";
import { SeriesPageChrome } from "./chrome";
import { SeriesBackdropHero, SeriesProjection } from "./hero";
import {
  SeasonRail,
  SeasonRailSkeleton,
  SeriesRecommendations,
} from "./seasons";

const MAX_VISIBLE_PEOPLE = 2;

const LANGUAGE_NAMES = new Intl.DisplayNames("en", { type: "language" });

function languageName(code: string | null): string | null {
  if (!code) return null;
  try {
    return LANGUAGE_NAMES.of(code) ?? code;
  } catch {
    return code;
  }
}

function pluralLabel(count: number, one: string, many: string): string {
  return count > 1 ? many : one;
}

function buildFacts(series: SeriesDetails): Fact[] {
  const creators = uniqueById(series.creators);
  const network = series.networks.map((entry) => entry.name).join(", ");
  const premiered = formatReleaseDate(series.firstAirDate);
  const language = languageName(series.originalLanguage);
  const status = seriesStatusFact(series);

  const facts: (Fact | false | null | "")[] = [
    creators.length > 0 &&
      namesFact(
        pluralLabel(creators.length, "Creator", "Creators"),
        MAX_VISIBLE_PEOPLE,
        creators.map(toFactName),
      ),
    network && textFact("Network", network),
    premiered && textFact("Premiered", premiered),
    series.seasonCount > 0 &&
      textFact(
        "Seasons",
        series.episodeCount > 0
          ? `${series.seasonCount} · ${countLabel(series.episodeCount, "episode")}`
          : String(series.seasonCount),
      ),
    language && textFact("Language", language),
    status && textFact("Status", status),
  ];
  return facts.filter((fact): fact is Fact => Boolean(fact));
}

function SeriesMeta({ series }: { series: SeriesDetails }): JSX.Element | null {
  const certificate = seriesCertification(series);
  const facts = [airSpan(series), runtimeLabel(series.runtimeMinutes)].filter(
    (fact): fact is string => Boolean(fact),
  );
  const genres = series.genres.map((genre) => genre.name).join(", ");
  if (facts.length === 0 && !certificate && !genres) return null;

  return (
    <DetailPart as="ul" className={MOVIE_HERO.facts} name="meta">
      {certificate ? (
        <li className={MOVIE_HERO.fact}>
          <span
            aria-label={`Rated ${certificate}`}
            className={MOVIE_HERO.plate}
          >
            {certificate}
          </span>
        </li>
      ) : null}
      {facts.map((fact) => (
        <li className={MOVIE_HERO.fact} key={fact}>
          {fact}
        </li>
      ))}
      {genres ? (
        <li className={cn(MOVIE_HERO.fact, MOVIE_HERO.genres)}>{genres}</li>
      ) : null}
    </DetailPart>
  );
}

function SeriesHeader({ series }: { series: SeriesDetails }): JSX.Element {
  const logo = pickLogo(series.images.logos);

  return (
    <>
      <div className={MOVIE_HERO.head}>
        <div className={MOVIE_HERO.marquee}>
          <DetailBloom
            as="h1"
            className={cn(titleClass(series.title), logo && "sr-only")}
            part="title"
            text={series.title}
          />
          {logo ? <DetailLogo logo={logo} title={series.title} /> : null}
        </div>
        <SeriesMeta series={series} />
      </div>
      {series.tagline ? (
        <DetailText
          as="p"
          className={MOVIE_HERO.tagline}
          part="tagline"
          text={series.tagline}
        />
      ) : null}
      {series.overview ? (
        <DetailText
          as="p"
          className={cn(
            MOVIE_HERO.synopsis,
            series.tagline ? MOVIE_HERO.synopsisEnd : MOVIE_HERO.story,
          )}
          part="overview"
          text={series.overview}
        />
      ) : null}
      {series.seasons.length > 0 ? (
        <div className="mt-fib-6 w-full">
          <Suspense
            fallback={<SeasonRailSkeleton count={series.seasons.length} />}
          >
            <SeasonRail seasons={series.seasons} series={series} />
          </Suspense>
        </div>
      ) : null}
      <DetailCredits facts={buildFacts(series)} />
    </>
  );
}

function SeriesView({ series }: { series: SeriesDetails }): JSX.Element {
  const backdrop = tmdbImageUrl("backdrop", series.backdropPath, "original");
  const { cast, crew } = toPersonEntries(series);
  const gallery = {
    backdrops: pathsOf(getGalleryImages(series.images)),
    posters: pathsOf(getPosterImages(series.images)),
  };
  const makers = uniqueById([
    ...series.networks,
    ...series.productionCompanies,
  ]);

  return (
    <DetailStage>
      <DetailLayout
        after={<SeriesRecommendations series={series.recommendations} />}
        backdrop={
          backdrop ? (
            <SeriesBackdropHero
              artwork={seriesArtworkKey(series.id)}
              series={series}
            />
          ) : null
        }
        className="movie-page"
        header={<SeriesHeader series={series} />}
        hero
        intermission={
          <SeriesProjection
            artwork={seriesArtworkKey(series.id)}
            series={series}
          />
        }
        main={
          <DetailViews
            home="overview"
            shown="overview"
            views={{
              overview: (
                <>
                  <DetailPeople cast={cast} crew={crew} />
                  <DetailCompanies companies={makers} />
                  <DetailGallery
                    backdrops={gallery.backdrops}
                    now
                    posters={gallery.posters}
                    title={series.title}
                  />
                  <DetailVideos
                    types={getVideoTypes(series)}
                    videos={series.videos}
                  />
                </>
              ),
            }}
          />
        }
        tall
        wall={
          <DetailGalleryWall
            back="Back to the series"
            backdrops={gallery.backdrops}
            posters={gallery.posters}
            title={series.title}
          />
        }
      />
    </DetailStage>
  );
}

export async function SeriesPageContent({
  id,
}: {
  id: number;
}): Promise<JSX.Element> {
  const result = await getSeriesDetails(id);
  if (!result.success) {
    if (result.error.kind === "not_found") notFound();
    throw new Error(`Series ${id} is unavailable (${result.error.kind})`);
  }

  const series: SeriesDetails = {
    ...result.data,
    backdropPath: pickEntryBackdrop(result.data),
  };
  const palette = await getAmbientPalette(
    detailSwatch(series.backdropPath, series.posterPath),
  );

  return (
    <>
      <SeriesPageChrome
        artwork={seriesArtworkKey(series.id)}
        description={seriesDescription(series)}
        palette={palette}
        series={series}
      />
      <SeriesView series={series} />
    </>
  );
}
