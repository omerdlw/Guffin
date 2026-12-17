import { FeatureSection } from "@/screen/detail/feature";
import { Read } from "@/motion/effects/read";
import { JSX, type ReactNode, Suspense } from "react";
import { notFound } from "next/navigation";
import {
  cn,
  DEAL_ITEM,
  marqueeClass,
  MOVIE_HERO,
  RADIUS,
  TONE,
} from "@/design/tokens";
import {
  DetailAwards,
  DetailCredits,
  DetailHeroFacts,
  DetailLayout,
  DetailLogo,
  DetailReviewsLayout,
  Heading,
  namesFact,
  textFact,
} from "@/screen/detail/layout";
import { DetailCompanies } from "@/screen/detail/companies";
import { hasAwards } from "@/screen/detail/awards-data";
import {
  detailSwatch,
  type Fact,
  formatReleaseDate,
  getGalleryImages,
  getPosterImages,
  getVideoTypes,
  pathsOf,
  pickEntryBackdrop,
  pickPortrait,
  runtimeLabel,
  TITLE_LIMITS,
  titleClass,
  toFactName,
  toPersonEntries,
  uniqueById,
} from "@/screen/detail/model";
import {
  DetailBloom,
  DetailPart,
  DetailSection,
  DetailText,
} from "@/screen/detail/theme";
import { MoviePopularLists } from "@/social/lists/popular";
import type { PopularList } from "@/social/lists/model";
import { getMoviePopularLists } from "@/social/lists/queries";
import type { MovieReviewSort } from "@/social/reviews/model";
import { MovieSocialProof } from "@/social/follows/social-proof";
import {
  type Awards,
  type MovieDetails,
  type MovieImages,
  pickLogo,
  tmdbImageUrl,
} from "@/lib/tmdb";
import {
  getAmbientPalette,
  getMovieAwards,
  getMovieDetails,
  getMovieImages,
} from "@/server/tmdb/client";
import { formatCompact, formatDay, formatPremiere } from "@/lib/format";
import { movieHref } from "@/lib/site";
import {
  artworkOf,
  type FilmStats,
  getDirectors,
  hasFilmStats,
  isReportedMoney,
} from "@/screen/movie/model";
import {
  getCollection,
  getFilmStats,
  getMovieNeighbours,
  getPeopleKnownFor,
} from "@/screen/movie/queries";
import {
  MovieViewProvider,
  MovieViews,
  ReelProvider,
} from "@/screen/movie/context";
import { DetailPeople } from "@/screen/detail/people";
import { MovieLogActions, MovieLogProvider } from "@/screen/movie/log-actions";
import {
  DetailGallery,
  DetailGalleryWall,
  DetailVideos,
} from "@/screen/detail/gallery";
import {
  MoneyCount,
  MovieBackdropHero,
  MovieProjection,
} from "@/screen/movie/hero";
import { MovieRatings } from "@/screen/movie/ratings";
import { MovieReviewDigest, MovieReviews } from "@/screen/movie/reviews";
import {
  AwardsAction,
  MoviePageChrome,
  MovieStage,
} from "@/screen/movie/chrome";
import { Carousel } from "@/design/primitives/carousel";
import { DockLink } from "@/design/dock/link";
import { Image } from "@/design/primitives/image";
import { MoviePosterLink } from "@/design/primitives/media-card";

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

const MAX_VISIBLE_PEOPLE = 2;

function getWriters(movie: MovieDetails, limit = MOVIE_WRITER_LIMIT) {
  return uniqueById(
    movie.credits.crew.filter(
      (c) => c.department === "Writing" && c.job && WRITING_JOBS.has(c.job),
    ),
  ).slice(0, limit);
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
      : [movie.releaseYear, runtimeLabel(movie.runtimeMinutes)].filter(Boolean)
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

function isReleased(movie: MovieDetails, now = new Date()): boolean {
  if (movie.status !== "Released" && movie.status !== "Unknown") return false;
  if (!movie.releaseDate) return movie.status === "Released";
  return new Date(movie.releaseDate) <= now;
}

function releaseFact(movie: MovieDetails, now = new Date()): string | null {
  const year = movie.releaseYear ? String(movie.releaseYear) : null;
  if (!isReleased(movie, now))
    return formatPremiere(movie.releaseDate, now) ? null : year;
  if (!movie.releaseYear || movie.releaseYear < now.getFullYear()) return year;
  return formatDay(movie.releaseDate, now) ?? year;
}

function MovieMeta({ movie }: { movie: MovieDetails }): JSX.Element | null {
  const certificate = getCertification(movie);
  const facts = [releaseFact(movie), runtimeLabel(movie.runtimeMinutes)].filter(
    (fact): fact is string => Boolean(fact),
  );
  const genres = movie.genres.map((genre) => genre.name).join(", ");
  if (facts.length === 0 && !certificate && !genres) return null;

  return (
    <DetailHeroFacts certificate={certificate} facts={facts} genres={genres} />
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
  const premiere = isReleased(movie) ? null : formatPremiere(movie.releaseDate);

  return (
    <>
      <div className={MOVIE_HERO.head}>
        <div className={MOVIE_HERO.marquee}>
          {premiere ? (
            <DetailPart as="p" className={MOVIE_HERO.kicker} name="kicker">
              {premiere}
            </DetailPart>
          ) : null}
          <DetailPart className={MOVIE_HERO.masthead} name="masthead">
            <DetailBloom
              as="h1"
              className={cn(titleClass(movie.title), logo && "sr-only")}
              part="title"
              text={movie.title}
            />
            {logo ? <DetailLogo logo={logo} title={movie.title} /> : null}
          </DetailPart>
          {movie.tagline ? (
            <DetailText
              as="p"
              className={MOVIE_HERO.tagline}
              part="tagline"
              text={movie.tagline}
            />
          ) : null}
        </div>
        <MovieMeta movie={movie} />
        {isReleased(movie) ? (
          <MovieRatings
            guffin={stats}
            movieId={movie.id}
            releaseDate={movie.releaseDate}
            tmdb={{ average: movie.voteAverage, votes: movie.voteCount }}
          />
        ) : null}
        <MovieLogActions>
          <Suspense fallback={null}>
            <MovieAwardsAction awards={awards} />
          </Suspense>
        </MovieLogActions>
        <div className={MOVIE_HERO.proof}>
          <MovieSocialProof movieId={movie.id} title={movie.title} />
        </div>
      </div>
      {movie.overview ? (
        <DetailPart as="p" className={MOVIE_HERO.synopsis} name="overview">
          <Read text={movie.overview} />
        </DetailPart>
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
  const portrait = pickPortrait(movie);
  const { cast, crew } = toPersonEntries(movie);
  const knownFor = getPeopleKnownFor({ cast, crew }, movie.id);
  const backdrops = getGalleryImages(images);
  const posters = getPosterImages(images);
  const gallery = { backdrops: pathsOf(backdrops), posters: pathsOf(posters) };

  if (page.kind === "reviews") {
    const reviewsLogo = pickLogo(movie.images.logos);
    return (
      <ReelProvider>
        <MovieStage board>
          <DetailReviewsLayout
            backdrop={
              backdrop ? (
                <MovieBackdropHero
                  movie={art}
                  portrait={portrait}
                  tall={false}
                />
              ) : null
            }
            className="movie-page"
            header={
              <MediaReviewsHeader
                href={movieHref(movie.id)}
                logo={
                  reviewsLogo ? (
                    <DetailLogo logo={reviewsLogo} title={movie.title} />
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
            backdrop={
              backdrop ? (
                <MovieBackdropHero movie={art} portrait={portrait} />
              ) : null
            }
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
                      <DetailPeople
                        cast={cast}
                        crew={crew}
                        knownFor={knownFor}
                      />
                      <Suspense fallback={null}>
                        <DetailCompanies
                          companies={movie.productionCompanies}
                        />
                      </Suspense>
                      <DetailGallery
                        backdrops={gallery.backdrops}
                        posters={gallery.posters}
                        title={movie.title}
                      />
                      <DetailVideos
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
              <DetailGalleryWall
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
            detailSwatch(outcome.data.backdropPath, outcome.data.posterPath),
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

async function MovieCollection({
  collection,
  movieId,
}: {
  collection: MovieDetails["collection"];
  movieId: number;
}): Promise<JSX.Element | null> {
  if (!collection) return null;
  const result = await getCollection(collection.id);
  if (!result.success || result.data.parts.length < 2) return null;
  const { backdropPath, name, parts } = result.data;
  const at = parts.findIndex((part) => part.id === movieId);
  const years = parts
    .map((part) => part.releaseYear)
    .filter((year): year is number => Boolean(year));
  const span =
    years.length > 0
      ? years[0] === years.at(-1)
        ? String(years[0])
        : `${years[0]} – ${years.at(-1)}`
      : null;
  const still = tmdbImageUrl("backdrop", backdropPath, "w1280");

  return (
    <FeatureSection className="flex w-full flex-col" cue="saga">
      <Heading title={name} />
      <DetailPart
        className="relative isolate overflow-hidden rounded-panel bg-surface-raised"
        name="panel"
      >
        {still ? (
          <>
            <Image
              alt=""
              className="object-cover"
              sizes="(min-width: 1024px) 1024px, 100vw"
              src={still}
              wrapperClassName="absolute inset-0 -z-10"
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-linear-to-t from-surface/90 via-surface/70 to-surface/40 md:bg-linear-to-r"
            />
          </>
        ) : null}
        <div className="flex flex-col gap-6 p-5 sm:p-6 md:flex-row md:items-center md:gap-10 md:p-8">
          <div className="flex shrink-0 flex-col gap-1">
            <span className={`${TONE.label} text-content-secondary`}>
              {at === -1 ? "The series" : "This film is"}
            </span>
            <span className="font-zuume text-figure text-content uppercase">
              {at === -1
                ? `${parts.length} films`
                : `Part ${at + 1} of ${parts.length}`}
            </span>
            {span ? (
              <span className="text-footnote text-content-tertiary tabular-nums">
                {span}
              </span>
            ) : null}
          </div>
          <div className="-mx-5 min-w-0 flex-1 sm:-mx-6 md:mx-0">
            <Carousel
              arrowClassName={TONE.arrows}
              className="px-5 sm:px-6 md:justify-end-safe md:px-0"
              itemClassName="w-24 sm:w-28"
              label={name}
              part="film"
            >
              {parts.map((part, index) => {
                const current = index === at;
                return (
                  <MoviePosterLink
                    key={part.id}
                    caption={
                      <span
                        className={cn(
                          "text-footnote tabular-nums",
                          current
                            ? "font-medium text-content"
                            : "text-content-tertiary",
                        )}
                      >
                        {current ? "This film" : (part.releaseYear ?? "TBA")}
                      </span>
                    }
                    movie={{
                      id: part.id,
                      posterPath: part.posterPath,
                      title: part.title,
                      year: part.releaseYear,
                    }}
                    radius={RADIUS.card}
                    sizes="112px"
                  />
                );
              })}
            </Carousel>
          </div>
        </div>
      </DetailPart>
    </FeatureSection>
  );
}
