import "server-only";
import { unstable_rethrow } from "next/navigation";
import { report } from "@omerdlw/base-framework/utils";
import { eq } from "drizzle-orm";
import { getViewerSession } from "@/server/auth";
import { getKnownFor, getSeriesKnownFor } from "@/screen/person/credits";
import { filmStats } from "@/server/db/schema";
import {
  type MovieDetails,
  TMDB_DEFAULT_LANGUAGE,
  TMDB_REVALIDATE,
  tmdbCacheTag,
} from "@/lib/tmdb";
import {
  discoverMovies,
  getMovieKeywords,
  getTmdbTransport,
} from "@/server/tmdb/client";
import { getPersonDetails } from "@/screen/person/queries";
import { type FilmStats, getDirectors } from "@/screen/movie/model";
import {
  FEATURED_PEOPLE,
  type KnownForMap,
  type PersonEntry,
} from "@/screen/detail/model";
import {
  type CareerFilm,
  gatherCandidates,
  type KeywordPage,
  type MovieKeyword,
  probeKeywords,
  rankCareerFilms,
  rankSimilar,
  type SimilarFilm,
  type SimilarSource,
} from "@/screen/movie/recommend";
import { cache } from "react";
import { err } from "@omerdlw/base-framework/result";
import { collectionDetailsSchema } from "@/server/tmdb/schemas";
import { checkLanguage, isTmdbId, tmdbErrors } from "@/server/tmdb/transport";

const CAST_KNOWN_FOR = 4;

export async function getFilmStats(tmdbId: number): Promise<FilmStats | null> {
  try {
    const { db } = await getViewerSession();
    const [data] = await db
      .select({
        average: filmStats.ratingAverage,
        liked: filmStats.likedCount,
        listed: filmStats.listedCount,
        rated: filmStats.ratingsCount,
        ratings: filmStats.ratings,
        reviews: filmStats.reviewsCount,
        watched: filmStats.watchedCount,
        watchlist: filmStats.watchlistCount,
      })
      .from(filmStats)
      .where(eq(filmStats.tmdbId, tmdbId))
      .limit(1);
    return data ? { ...data, rated: data.rated ?? 0 } : null;
  } catch (error) {
    unstable_rethrow(error);
    report("Film stats read", error);
    return null;
  }
}

export async function getPeopleKnownFor(
  people: { cast: readonly PersonEntry[]; crew: readonly PersonEntry[] },
  skipId: number,
  of: "movie" | "series" = "movie",
): Promise<KnownForMap> {
  const pick = of === "series" ? getSeriesKnownFor : getKnownFor;
  const load = async (kind: "cast" | "crew") => {
    const featured = people[kind].slice(0, FEATURED_PEOPLE);
    const entries = await Promise.all(
      featured.map(async (person) => {
        const result = await getPersonDetails(person.id);
        if (!result.success) return [person.id, []] as const;
        return [
          person.id,
          pick(result.data, kind, skipId, CAST_KNOWN_FOR),
        ] as const;
      }),
    );
    return Object.fromEntries(entries);
  };
  try {
    const [cast, crew] = await Promise.all([load("cast"), load("crew")]);
    return { cast, crew };
  } catch (error) {
    report("Cast known-for read", error);
    return { cast: {}, crew: {} };
  }
}

const NEIGHBOUR_DIRECTORS = 2;
const CAREER_ROW_MIN = 2;
const STAR_BILLING = 3;

interface CareerRow {
  names: string[];
  films: CareerFilm[];
}

interface MovieNeighbours {
  director: CareerRow | null;
  star: CareerRow | null;
  similar: SimilarFilm[];
}

const NO_NEIGHBOURS: MovieNeighbours = {
  director: null,
  similar: [],
  star: null,
};

async function getCollectionIds(movie: MovieDetails): Promise<Set<number>> {
  if (!movie.collection) return new Set();
  const result = await getCollection(movie.collection.id);
  return new Set(
    result.success ? result.data.parts.map((part) => part.id) : [],
  );
}

async function getDirectorFilms(movie: MovieDetails): Promise<CareerRow> {
  const directors = getDirectors(movie).slice(0, NEIGHBOUR_DIRECTORS);
  const people = await Promise.all(
    directors.map((director) => getPersonDetails(director.id)),
  );
  return {
    names: directors.map((director) => director.name),
    films: people.flatMap((result) =>
      result.success
        ? result.data.credits.crew.filter((credit) => credit.job === "Director")
        : [],
    ),
  };
}

async function getStarFilms(movie: MovieDetails): Promise<CareerRow | null> {
  const directors = new Set(getDirectors(movie).map((person) => person.id));
  const lead = [...movie.credits.cast]
    .sort((a, b) => a.order - b.order)
    .find((member) => !directors.has(member.id));
  if (!lead) return null;
  const result = await getPersonDetails(lead.id);
  if (!result.success) return null;
  return {
    names: [lead.name],
    films: result.data.credits.cast.filter(
      (credit) => credit.order <= STAR_BILLING,
    ),
  };
}

function careerRow(
  row: CareerRow | null,
  exclude: ReadonlySet<number>,
): CareerRow | null {
  if (!row) return null;
  const films = rankCareerFilms(row.films, exclude);
  return films.length >= CAREER_ROW_MIN ? { names: row.names, films } : null;
}

function similarSource(movie: MovieDetails): SimilarSource {
  return {
    genreIds: movie.genres.map((genre) => genre.id),
    id: movie.id,
    keywords: movie.keywords,
    originalLanguage: movie.originalLanguage,
    releaseYear: movie.releaseYear,
  };
}

async function getKeywordPages(source: SimilarSource): Promise<KeywordPage[]> {
  const pages = await Promise.all(
    probeKeywords(source).map(async (keyword) => {
      const result = await discoverMovies({
        keyword: keyword.id,
        sort: "vote_count.desc",
      });
      return result.success
        ? {
            keyword,
            results: result.data.results,
            total: result.data.totalResults,
          }
        : null;
    }),
  );
  return pages.filter((page) => page !== null);
}

async function getSimilar(
  movie: MovieDetails,
  source: SimilarSource,
  pages: readonly KeywordPage[],
  exclude: ReadonlySet<number>,
): Promise<SimilarFilm[]> {
  const candidates = gatherCandidates(
    source,
    pages,
    movie.recommendations,
    exclude,
  );
  const keywords = await Promise.all(
    candidates.map(async ({ film }) => {
      const result = await getMovieKeywords(film.id);
      return [film.id, result.success ? result.data : []] as const;
    }),
  );
  return rankSimilar(
    source,
    pages,
    candidates,
    new Map<number, readonly MovieKeyword[]>(keywords),
  );
}

export async function getMovieNeighbours(
  movie: MovieDetails,
): Promise<MovieNeighbours> {
  try {
    const source = similarSource(movie);
    const [collection, pages, directors, lead] = await Promise.all([
      getCollectionIds(movie),
      getKeywordPages(source),
      getDirectorFilms(movie),
      getStarFilms(movie),
    ]);
    const shown = new Set([movie.id, ...collection]);
    const take = (row: CareerRow | null) => {
      for (const film of row?.films ?? []) shown.add(film.id);
      return row;
    };
    const director = take(careerRow(directors, shown));
    const star = take(careerRow(lead, shown));
    return {
      director,
      similar: await getSimilar(movie, source, pages, shown),
      star,
    };
  } catch (error) {
    unstable_rethrow(error);
    report("Movie neighbours read", error);
    return NO_NEIGHBOURS;
  }
}

export const getCollection = cache(
  async (id: number, language = TMDB_DEFAULT_LANGUAGE) => {
    if (!isTmdbId(id)) {
      return err(
        tmdbErrors.invalidRequest("Collection id must be a positive integer"),
      );
    }
    const languageError = checkLanguage(language);
    if (languageError) return err(languageError);
    return getTmdbTransport().request({
      path: `/collection/${id}`,
      query: { language },
      schema: collectionDetailsSchema,
      revalidate: TMDB_REVALIDATE.movie,
      tags: [tmdbCacheTag("collection", id)],
    });
  },
);
