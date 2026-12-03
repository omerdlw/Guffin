import "server-only";
import { type JSX, type ReactNode, Suspense } from "react";
import { notFound } from "next/navigation";
import { Carousel, cn, DockLink, Image } from "@/ui";
import {
  DEAL_ITEM,
  DETAIL,
  marqueeClass,
  MOVIE_HERO,
  RADIUS,
  TONE,
} from "@/ui/tokens";
import {
  DetailAwards,
  DetailCredits,
  DetailLayout,
  DetailReviewsLayout,
  Heading,
  namesFact,
  textFact,
} from "@/features/detail-page/components/layout";
import {
  type Fact,
  type FactName,
  hasAwards,
} from "@/features/detail-page/model";
import {
  DetailBloom,
  DetailPart,
  DetailSection,
  DetailText,
} from "@/features/detail-page/motion";
import { MoviePopularLists } from "@/features/lists/components/popular-lists";
import type { PopularList } from "@/features/lists/model";
import { getMoviePopularLists } from "@/features/lists/queries";
import type { MovieReviewSort } from "@/features/reviews/model";
import { MovieSocialProof } from "@/features/social/components/social-proof";
import {
  type Awards,
  type MovieDetails,
  type MovieImages,
  pickLogo,
  tmdbImageUrl,
} from "@/infrastructure/tmdb/model";
import {
  getAmbientPalette,
  getMovieAwards,
  getMovieDetails,
  getMovieImages,
} from "@/infrastructure/tmdb/server";
import { formatCompact, formatDay } from "@/shared/format";
import { movieHref, personHref } from "@/shared/site";
import {
  artworkOf,
  type FilmStats,
  getDirectors,
  getGalleryImages,
  getPosterImages,
  getVideoTypes,
  hasFilmStats,
  isReportedMoney,
  movieSwatch,
  movieTitleClass,
  pathsOf,
  type PersonEntry,
  pickEntryBackdrop,
  TITLE_LIMITS,
  uniqueById,
} from "../model";
import {
  getFilmStats,
  getMovieNeighbours,
  getPeopleKnownFor,
} from "../queries";
import { MovieViewProvider, MovieViews, ReelProvider } from "../view-context";
import { MoviePeople } from "./cast";
import { MovieLogActions, MovieLogProvider } from "./collection-actions";
import { MovieGallery, MovieGalleryWall, MovieVideos } from "./gallery";
import { MovieCollection, MovieCompanies } from "./makers";
import { MoneyCount, MovieBackdropHero, MovieProjection } from "./media";
import { MovieRatings } from "./ratings";
import { MovieReviewDigest, MovieReviews } from "./reviews";
import {
  AwardsAction,
  MoviePageChrome,
  MoviePosterLink,
  MovieStage,
} from "./stage";

type AwardsRequest = Promise<Awards | null>;

type MoviePageKind =
  | { kind: "film"; popularLists: Promise<PopularList[]> }
  | { kind: "reviews"; sort: MovieReviewSort };

const MOVIE_WRITER_LIMIT = 10;

const MOVIE_CERTIFICATION_REGION = "US";

const WRITING_JOBS: ReadonlySet<string> = new Set([
  "Screenplay",
  "Writer",
  "Story",
  "Novel",
  "Author",
]);

const RELEASE_TYPE_PRIORITY = [3, 2, 4, 5, 6, 1];

const MOVIE_DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
});

const CREW_JOB_PRIORITY = [
  "Director",
  "Screenplay",
  "Writer",
  "Story",
  "Producer",
  "Executive Producer",
  "Director of Photography",
  "Original Music Composer",
  "Editor",
  "Production Design",
  "Costume Design",
];

const MAX_VISIBLE_PEOPLE = 2;

function formatReleaseDate(date: string | null): string | null {
  if (!date) return null;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(parsed.getTime())
    ? null
    : MOVIE_DATE_FORMAT.format(parsed);
}

function getWriters(movie: MovieDetails, limit = MOVIE_WRITER_LIMIT) {
  return uniqueById(
    movie.credits.crew.filter(
      (c) => c.department === "Writing" && c.job && WRITING_JOBS.has(c.job),
    ),
  ).slice(0, limit);
}

function getCast(movie: MovieDetails) {
  return uniqueById([...movie.credits.cast].sort((a, b) => a.order - b.order));
}

function getCrew(movie: MovieDetails): PersonEntry[] {
  const people = new Map<number, PersonEntry & { rank: number }>();
  const rankOf = (job: string | null) => {
    const index = job ? CREW_JOB_PRIORITY.indexOf(job) : -1;
    return index === -1 ? CREW_JOB_PRIORITY.length : index;
  };

  for (const member of movie.credits.crew) {
    if (!member.job) continue;
    const existing = people.get(member.id);
    if (!existing) {
      people.set(member.id, {
        id: member.id,
        name: member.name,
        profilePath: member.profilePath,
        rank: rankOf(member.job),
        subtitle: member.job,
      });
    } else {
      if (!existing.subtitle.split(" / ").includes(member.job)) {
        existing.subtitle = `${existing.subtitle} / ${member.job}`;
      }
      existing.rank = Math.min(existing.rank, rankOf(member.job));
    }
  }

  return [...people.values()]
    .sort((a, b) => a.rank - b.rank)
    .map(({ rank: _rank, ...entry }) => entry);
}

function getOriginalLanguageName(movie: MovieDetails): string | null {
  return (
    movie.spokenLanguages.find((l) => l.code === movie.originalLanguage)
      ?.englishName ?? movie.originalLanguage
  );
}

function getCertification(
  movie: MovieDetails,
  region: string = MOVIE_CERTIFICATION_REGION,
): string | null {
  const releases =
    movie.releaseDates.find((r) => r.region === region)?.releases ?? [];
  const rank = (type: number) => {
    const index = RELEASE_TYPE_PRIORITY.indexOf(type);
    return index === -1 ? RELEASE_TYPE_PRIORITY.length : index;
  };
  return (
    [...releases]
      .filter((r) => r.certification)
      .sort((a, b) => rank(a.type) - rank(b.type))[0]?.certification ?? null
  );
}

const toFactName = (person: {
  id: number;
  name: string;
  profilePath?: string | null;
}): FactName => ({
  href: personHref(person.id),
  image: tmdbImageUrl("profile", person.profilePath, "w185"),
  text: person.name,
});

function toPersonEntries(movie: MovieDetails): {
  cast: PersonEntry[];
  crew: PersonEntry[];
} {
  return {
    cast: getCast(movie).map((member) => ({
      id: member.id,
      name: member.name,
      profilePath: member.profilePath,
      subtitle: member.character ?? "Cast",
    })),
    crew: getCrew(movie),
  };
}

function MovieAwards({ awards }: { awards: AwardsRequest }): JSX.Element {
  return (
    <DetailAwards
      awards={awards}
      groupings={["board", "organizations", "timeline"]}
      showRecipients
    />
  );
}

async function MovieAwardsAction({
  awards,
}: {
  awards: AwardsRequest;
}): Promise<JSX.Element | null> {
  if (!hasAwards(await awards)) return null;
  return <AwardsAction />;
}

function pluralLabel(count: number, one: string, many: string): string {
  return count > 1 ? many : one;
}

function buildFacts(movie: MovieDetails): Fact[] {
  const directors = getDirectors(movie);
  const writers = getWriters(movie);
  const language = getOriginalLanguageName(movie);
  const released = formatReleaseDate(movie.releaseDate);

  const facts: (Fact | false | null | "")[] = [
    directors.length > 0 &&
      namesFact(
        pluralLabel(directors.length, "Director", "Directors"),
        MAX_VISIBLE_PEOPLE,
        directors.map(toFactName),
      ),
    writers.length > 0 &&
      namesFact(
        pluralLabel(writers.length, "Writer", "Writers"),
        MAX_VISIBLE_PEOPLE,
        writers.map(toFactName),
      ),
    released && textFact("Released", released),
    language && textFact("Language", language),
    movie.status !== "Unknown" &&
      movie.status !== "Released" &&
      textFact("Status", movie.status),
    isReportedMoney(movie.budget) && {
      label: "Budget",
      value: (index) => <MoneyCount index={index} value={movie.budget ?? 0} />,
    },
    isReportedMoney(movie.revenue) && {
      label: "Revenue",
      value: (index) => <MoneyCount index={index} value={movie.revenue ?? 0} />,
    },
  ];
  return facts.filter((fact): fact is Fact => Boolean(fact));
}

function formatRuntime(minutes: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

function describeMovie(movie: MovieDetails, stats: FilmStats | null): string {
  const line = hasFilmStats(stats)
    ? [
        stats.watched > 0 ? `${formatCompact(stats.watched)} watched` : null,
        stats.listed > 0
          ? `${formatCompact(stats.listed)} ${stats.listed === 1 ? "list" : "lists"}`
          : null,
        stats.liked > 0
          ? `${formatCompact(stats.liked)} ${stats.liked === 1 ? "like" : "likes"}`
          : null,
      ]
    : [];
  const members = line.filter(Boolean);
  return (
    members.length > 0
      ? members
      : [movie.releaseYear, formatRuntime(movie.runtimeMinutes)].filter(Boolean)
  ).join(" · ");
}

interface RowFilm {
  id: number;
  posterPath: string | null;
  title: string;
  releaseYear: number | null;
}

function PosterRow({
  films,
  title,
}: {
  films: readonly RowFilm[];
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
        {films.map((film) => (
          <MoviePosterLink
            key={film.id}
            movie={{
              id: film.id,
              posterPath: film.posterPath,
              title: film.title,
              year: film.releaseYear,
            }}
            radius={RADIUS.card}
            sizes="(min-width: 768px) 22vw, 30vw"
          />
        ))}
      </Carousel>
    </DetailSection>
  );
}

async function MovieNeighbours({
  movie,
}: {
  movie: MovieDetails;
}): Promise<JSX.Element | null> {
  const { director, similar, star } = await getMovieNeighbours(movie);
  if (!director && !star && similar.length === 0) return null;

  return (
    <>
      {director ? (
        <PosterRow
          films={director.films}
          title={`More from ${director.names.join(" & ")}`}
        />
      ) : null}
      {star ? (
        <PosterRow
          films={star.films}
          title={`More with ${star.names.join(" & ")}`}
        />
      ) : null}
      {similar.length > 0 ? (
        <PosterRow films={similar} title="More like this" />
      ) : null}
    </>
  );
}

const LOGO_WIDTH = 500;

function MovieLogo({
  logo,
  title,
}: {
  logo: { aspect: number; mono: boolean; path: string };
  title: string;
}): JSX.Element {
  return (
    <DetailPart name="logo">
      <Image
        alt={title}
        className={cn(DETAIL.logo, logo.mono && DETAIL.logoMono)}
        fit="contain"
        height={Math.round(LOGO_WIDTH / logo.aspect)}
        layout="intrinsic"
        priority
        src={tmdbImageUrl("logo", logo.path, "w500")}
        srcSet={`${tmdbImageUrl("logo", logo.path, "w500")} 1x, ${tmdbImageUrl("logo", logo.path, "original")} 2x`}
        width={LOGO_WIDTH}
      />
    </DetailPart>
  );
}

function releaseFact(movie: MovieDetails, now = new Date()): string | null {
  const year = movie.releaseYear ? String(movie.releaseYear) : null;
  if (!movie.releaseYear || movie.releaseYear < now.getFullYear()) return year;
  return formatDay(movie.releaseDate, now) ?? year;
}

function MovieMeta({ movie }: { movie: MovieDetails }): JSX.Element | null {
  const certificate = getCertification(movie);
  const facts = [
    releaseFact(movie),
    formatRuntime(movie.runtimeMinutes),
  ].filter((fact): fact is string => Boolean(fact));
  const genres = movie.genres.map((genre) => genre.name).join(", ");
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

function MovieHeader({
  awards,
  movie,
  stats,
}: {
  awards: AwardsRequest;
  movie: MovieDetails;
  stats: FilmStats | null;
}): JSX.Element {
  const logo = pickLogo(movie.images.logos);

  return (
    <>
      <div className={MOVIE_HERO.head}>
        <DetailBloom
          as="h1"
          className={cn(movieTitleClass(movie.title), logo && "sr-only")}
          part="title"
          text={movie.title}
        />
        {logo ? <MovieLogo logo={logo} title={movie.title} /> : null}
        <MovieMeta movie={movie} />
        <MovieRatings
          guffin={stats}
          movieId={movie.id}
          releaseDate={movie.releaseDate}
          tmdb={{ average: movie.voteAverage, votes: movie.voteCount }}
        />
        <MovieLogActions>
          <Suspense fallback={null}>
            <MovieAwardsAction awards={awards} />
          </Suspense>
        </MovieLogActions>
        <div className={MOVIE_HERO.proof}>
          <MovieSocialProof movieId={movie.id} title={movie.title} />
        </div>
      </div>
      {movie.tagline ? (
        <DetailText
          as="p"
          className={MOVIE_HERO.tagline}
          part="tagline"
          text={movie.tagline}
        />
      ) : null}
      {movie.overview ? (
        <DetailText
          as="p"
          className={cn(
            MOVIE_HERO.synopsis,
            movie.tagline ? MOVIE_HERO.synopsisEnd : MOVIE_HERO.story,
          )}
          part="overview"
          text={movie.overview}
        />
      ) : null}
      <DetailCredits facts={buildFacts(movie)} />
    </>
  );
}

function MovieView({
  awards,
  images,
  movie,
  page,
  stats,
}: {
  awards: Promise<Awards | null>;
  images: MovieImages;
  movie: MovieDetails;
  page: MoviePageKind;
  stats: FilmStats | null;
}): JSX.Element {
  const backdrop = tmdbImageUrl("backdrop", movie.backdropPath, "original");
  const art = artworkOf(movie);
  const { cast, crew } = toPersonEntries(movie);
  const knownFor = getPeopleKnownFor({ cast, crew }, movie.id);
  const backdrops = getGalleryImages(images);
  const posters = getPosterImages(images);
  const gallery = { backdrops: pathsOf(backdrops), posters: pathsOf(posters) };

  if (page.kind === "reviews") {
    const reviewsLogo = pickLogo(movie.images.logos);
    return (
      <ReelProvider>
        <MovieStage>
          <DetailReviewsLayout
            backdrop={
              backdrop ? <MovieBackdropHero movie={art} tall={false} /> : null
            }
            className="movie-page"
            header={
              <MediaReviewsHeader
                href={movieHref(movie.id)}
                logo={
                  reviewsLogo ? (
                    <MovieLogo logo={reviewsLogo} title={movie.title} />
                  ) : null
                }
                title={movie.title}
              />
            }
            intermission={<MovieProjection movie={art} />}
            main={
              <MovieReviews
                initialSort={page.sort}
                movieId={movie.id}
                title={movie.title}
              />
            }
          />
        </MovieStage>
      </ReelProvider>
    );
  }

  return (
    <ReelProvider>
      <MovieStage>
        <MovieLogProvider
          movie={{
            id: movie.id,
            releaseDate: movie.releaseDate,
            title: movie.title,
          }}
        >
          <DetailLayout
            after={
              <>
                <MovieReviewDigest movieId={movie.id} title={movie.title} />
                <Suspense fallback={null}>
                  <MoviePopularLists lists={page.popularLists} />
                </Suspense>
                <Suspense fallback={null}>
                  <MovieCollection
                    collection={movie.collection}
                    movieId={movie.id}
                  />
                </Suspense>
                <Suspense fallback={null}>
                  <MovieNeighbours movie={movie} />
                </Suspense>
              </>
            }
            backdrop={backdrop ? <MovieBackdropHero movie={art} /> : null}
            className="movie-page"
            header={<MovieHeader awards={awards} movie={movie} stats={stats} />}
            hero
            intermission={<MovieProjection movie={art} />}
            main={
              <MovieViews
                views={{
                  awards: (
                    <Suspense fallback={null}>
                      <MovieAwards awards={awards} />
                    </Suspense>
                  ),
                  overview: (
                    <>
                      <MoviePeople
                        cast={cast}
                        crew={crew}
                        knownFor={knownFor}
                      />
                      <Suspense fallback={null}>
                        <MovieCompanies companies={movie.productionCompanies} />
                      </Suspense>
                      <MovieGallery
                        backdrops={gallery.backdrops}
                        now
                        posters={gallery.posters}
                        title={movie.title}
                      />
                      <MovieVideos
                        types={getVideoTypes(movie)}
                        videos={movie.videos}
                      />
                    </>
                  ),
                }}
              />
            }
            tall
            wall={
              <MovieGalleryWall
                backdrops={gallery.backdrops}
                posters={gallery.posters}
                title={movie.title}
              />
            }
          />
        </MovieLogProvider>
      </MovieStage>
    </ReelProvider>
  );
}

export async function MoviePageContent({
  id,
  reviews = null,
}: {
  id: number;
  reviews?: { sort: MovieReviewSort } | null;
}): Promise<JSX.Element> {
  const details = getMovieDetails(id).then((outcome) =>
    outcome.success
      ? {
          ...outcome,
          data: {
            ...outcome.data,
            backdropPath: pickEntryBackdrop(outcome.data),
          },
        }
      : outcome,
  );
  const [result, pictures, palette, stats] = await Promise.all([
    details,
    getMovieImages(id),
    details.then((outcome) =>
      outcome.success
        ? getAmbientPalette(
            movieSwatch(outcome.data.backdropPath, outcome.data.posterPath),
          )
        : null,
    ),
    getFilmStats(id),
  ]);
  if (!result.success) {
    if (result.error.kind === "not_found") notFound();
    throw new Error(`Movie ${id} is unavailable (${result.error.kind})`);
  }

  const awards = getMovieAwards(id).then((outcome) =>
    outcome.success ? outcome.data : null,
  );

  return (
    <MovieViewProvider>
      <MoviePageChrome
        description={describeMovie(result.data, stats)}
        hasProviders={Object.keys(result.data.watchProviders).length > 0}
        movie={artworkOf(result.data)}
        palette={palette}
        releaseDate={result.data.releaseDate}
        reviews={reviews !== null}
      />
      <MovieView
        awards={awards}
        images={pictures.success ? pictures.data : result.data.images}
        movie={result.data}
        page={
          reviews
            ? { kind: "reviews", ...reviews }
            : { kind: "film", popularLists: getMoviePopularLists(id) }
        }
        stats={stats}
      />
    </MovieViewProvider>
  );
}

function MediaReviewsHeader({
  href,
  logo = null,
  title,
}: {
  href: string;
  logo?: ReactNode;
  title: string;
}): JSX.Element {
  return (
    <DockLink
      aria-label={`Back to ${title}`}
      className="ui-fade flex flex-col items-center [--touch-kids:none] hover:opacity-80"
      href={href}
    >
      {logo ? (
        <h1 className="flex justify-center">{logo}</h1>
      ) : (
        <DetailBloom
          as="h1"
          className={marqueeClass(title, TITLE_LIMITS)}
          part="title"
          text={title}
        />
      )}
    </DockLink>
  );
}
