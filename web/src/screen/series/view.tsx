import "server-only";
import { type JSX, Suspense } from "react";
import { notFound } from "next/navigation";
import { cn } from "@/design";
import { MOVIE_HERO } from "@/design/tokens";
import { DetailStage } from "@/screen/detail/stage";
import { DetailPeople } from "@/screen/detail/people";
import {
  DetailGallery,
  DetailGalleryWall,
  DetailVideos,
} from "@/screen/detail/gallery";
import {
  DetailAwards,
  DetailCredits,
  DetailLayout,
  DetailLogo,
  namesFact,
  textFact,
} from "@/screen/detail/layout";
import { DetailCompanies } from "@/screen/detail/companies";
import { hasAwards } from "@/screen/detail/awards-data";
import { AwardsAction } from "@/screen/movie/chrome";
import { MovieViewProvider, MovieViews } from "@/screen/movie/context";
import { MovieRatings } from "@/screen/movie/ratings";
import { getPeopleKnownFor } from "@/screen/movie/queries";
import { DetailBloom, DetailPart, DetailText } from "@/screen/detail/theme";
import {
  type Fact,
  formatReleaseDate,
  getVideoTypes,
  detailSwatch,
  titleClass,
  pickEntryBackdrop,
  runtimeLabel,
  toFactName,
  toPersonEntries,
  uniqueById,
} from "@/screen/detail/model";
import {
  type Awards,
  pickLogo,
  type SeriesDetails,
  tmdbImageUrl,
} from "@/lib/tmdb";
import {
  getAmbientPalette,
  getSeriesAwards,
  getSeriesDetails,
} from "@/server/tmdb/client";
import {
  airSpan,
  countLabel,
  seriesCertification,
  seriesArtworkKey,
  describeSeriesStats,
  seriesDescription,
  seriesStatusFact,
} from "./model";
import { SeriesPageChrome } from "./chrome";
import { SeriesBackdropHero, SeriesProjection } from "./hero";
import { SeriesLogActions } from "./log-actions";
import { SeriesLogProvider } from "./log-state";
import { SeasonRail, SeasonRailSkeleton, SeriesNeighbourRows } from "./seasons";
import {
  getSeriesGallery,
  getSeriesStats,
  type SeriesGallery,
} from "./queries";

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

const REGION_NAMES = new Intl.DisplayNames("en", { type: "region" });

function regionName(code: string): string {
  try {
    return REGION_NAMES.of(code) ?? code;
  } catch {
    return code;
  }
}

const FACT_COLUMNS = 3;

function evenOut(core: Fact[], extras: Fact[]): Fact[] {
  const facts = [...core];
  for (const extra of extras) {
    if (facts.length % FACT_COLUMNS === 0) break;
    facts.push(extra);
  }
  const whole = facts.length - (facts.length % FACT_COLUMNS);
  return whole >= FACT_COLUMNS ? facts.slice(0, whole) : facts;
}

function buildFacts(series: SeriesDetails): Fact[] {
  const creators = uniqueById(series.creators);
  const network = series.networks.map((entry) => entry.name).join(", ");
  const premiered = formatReleaseDate(series.firstAirDate);
  const language = languageName(series.originalLanguage);
  const status = seriesStatusFact(series);
  const finished = status === "Ended" || status === "Canceled";
  const lastAired = finished ? formatReleaseDate(series.lastAirDate) : null;
  const runtime = runtimeLabel(series.runtimeMinutes);
  const countries = series.originCountries.map(regionName);

  const core: (Fact | false | null | "")[] = [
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
  const extras: (Fact | false | null | "")[] = [
    lastAired && textFact("Last aired", lastAired),
    countries.length > 0 &&
      textFact(
        pluralLabel(countries.length, "Country", "Countries"),
        countries.join(", "),
      ),
    runtime && textFact("Runtime", `${runtime} / episode`),
  ];
  const real = (facts: (Fact | false | null | "")[]) =>
    facts.filter((fact): fact is Fact => Boolean(fact));
  return evenOut(real(core), real(extras));
}

function hasAired(series: SeriesDetails, now = new Date()): boolean {
  if (!series.firstAirDate) return false;
  return Date.parse(series.firstAirDate) <= now.getTime();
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

type AwardsRequest = Promise<Awards | null>;

function SeriesAwards({ awards }: { awards: AwardsRequest }): JSX.Element {
  return (
    <DetailAwards
      awards={awards}
      groupings={["board", "organizations", "timeline"]}
      showRecipients
    />
  );
}

async function SeriesAwardsAction({
  awards,
}: {
  awards: AwardsRequest;
}): Promise<JSX.Element | null> {
  if (!hasAwards(await awards)) return null;
  return <AwardsAction />;
}

function SeriesHeader({
  awards,
  series,
}: {
  awards: AwardsRequest;
  series: SeriesDetails;
}): JSX.Element {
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
        {hasAired(series) ? (
          <MovieRatings
            guffin={null}
            kind="series"
            movieId={series.id}
            releaseDate={series.lastAirDate ?? series.firstAirDate}
            tmdb={{ average: series.voteAverage, votes: series.voteCount }}
          />
        ) : null}
        <SeriesLogActions>
          <Suspense fallback={null}>
            <SeriesAwardsAction awards={awards} />
          </Suspense>
        </SeriesLogActions>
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

function SeriesView({
  awards,
  gallery,
  series,
}: {
  awards: AwardsRequest;
  gallery: SeriesGallery;
  series: SeriesDetails;
}): JSX.Element {
  const backdrop = tmdbImageUrl("backdrop", series.backdropPath, "original");
  const { cast, crew } = toPersonEntries(series);
  const knownFor = getPeopleKnownFor({ cast, crew }, series.id, "series");
  const makers = [
    ...uniqueById(series.networks).map((entry) => ({
      ...entry,
      kind: "network" as const,
    })),
    ...uniqueById(series.productionCompanies),
  ];

  return (
    <SeriesLogProvider
      series={{
        hasAired: hasAired(series),
        id: series.id,
        title: series.title,
      }}
    >
      <DetailStage>
        <DetailLayout
          after={
            <Suspense fallback={null}>
              <SeriesNeighbourRows
                recommendations={series.recommendations}
                series={series}
              />
            </Suspense>
          }
          backdrop={
            backdrop ? (
              <SeriesBackdropHero
                artwork={seriesArtworkKey(series.id)}
                series={series}
              />
            ) : null
          }
          className="movie-page"
          header={<SeriesHeader awards={awards} series={series} />}
          hero
          intermission={
            <SeriesProjection
              artwork={seriesArtworkKey(series.id)}
              series={series}
            />
          }
          main={
            <MovieViews
              views={{
                awards: (
                  <Suspense fallback={null}>
                    <SeriesAwards awards={awards} />
                  </Suspense>
                ),
                overview: (
                  <>
                    <DetailPeople cast={cast} crew={crew} knownFor={knownFor} />
                    <Suspense fallback={null}>
                      <DetailCompanies companies={makers} />
                    </Suspense>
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
    </SeriesLogProvider>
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
  const [palette, gallery, stats] = await Promise.all([
    getAmbientPalette(detailSwatch(series.backdropPath, series.posterPath)),
    getSeriesGallery(series),
    getSeriesStats(id),
  ]);

  const awards = getSeriesAwards(id).then((outcome) =>
    outcome.success ? outcome.data : null,
  );

  return (
    <MovieViewProvider>
      <SeriesPageChrome
        artwork={seriesArtworkKey(series.id)}
        description={describeSeriesStats(stats, seriesDescription(series))}
        hasProviders={Object.keys(series.watchProviders).length > 0}
        palette={palette}
        series={series}
      />
      <SeriesView awards={awards} gallery={gallery} series={series} />
    </MovieViewProvider>
  );
}
