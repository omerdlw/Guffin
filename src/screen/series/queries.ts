import "server-only";
import { unstable_rethrow } from "next/navigation";
import { report } from "@omerdlw/base-framework/utils";
import type { MovieImages, PersonDetails, SeriesDetails } from "@/lib/tmdb";
import {
  getSeasonCounts,
  getSeasonDetails,
  getSeriesImages,
} from "@/server/tmdb/client";
import {
  getGalleryImages,
  getPosterImages,
  pathsOf,
} from "@/screen/detail/model";
import { getPersonDetails } from "@/screen/person/queries";
import { getViewerSession } from "@/server/auth";
import { type SeriesStats } from "./model";
import { type CareerFilm, rankCareerFilms } from "@/screen/movie/recommend";

const NEIGHBOUR_CREATORS = 2;
const CAREER_ROW_MIN = 2;
const LEAD_MIN_EPISODES = 5;

interface SeriesRow {
  films: CareerFilm[];
  names: string[];
  seasons: Readonly<Record<number, number>>;
}

interface SeriesNeighbours {
  creator: SeriesRow | null;
  star: SeriesRow | null;
}

const NONE: SeriesNeighbours = { creator: null, star: null };

const careerOf = (credit: {
  firstAirYear: number | null;
  id: number;
  posterPath: string | null;
  title: string;
  voteAverage: number;
  voteCount: number;
}): CareerFilm => ({
  id: credit.id,
  posterPath: credit.posterPath,
  releaseYear: credit.firstAirYear,
  title: credit.title,
  voteAverage: credit.voteAverage,
  voteCount: credit.voteCount,
});

function createdBy(person: PersonDetails): CareerFilm[] {
  return person.seriesCredits.crew
    .filter((credit) => credit.job === "Creator")
    .map(careerOf);
}

function starredIn(person: PersonDetails): CareerFilm[] {
  return person.seriesCredits.cast
    .filter((credit) => credit.episodes >= LEAD_MIN_EPISODES)
    .map(careerOf);
}

async function rowOf(
  names: string[],
  films: CareerFilm[],
  exclude: Set<number>,
): Promise<SeriesRow | null> {
  const ranked = rankCareerFilms(films, exclude);
  if (ranked.length < CAREER_ROW_MIN) return null;
  for (const film of ranked) exclude.add(film.id);
  return {
    films: ranked,
    names,
    seasons: await getSeasonCounts(ranked.map((film) => film.id)),
  };
}

export async function getSeriesNeighbours(
  series: SeriesDetails,
): Promise<SeriesNeighbours> {
  try {
    const creators = series.creators.slice(0, NEIGHBOUR_CREATORS);
    const lead = [...series.credits.cast].sort((a, b) => a.order - b.order)[0];
    const [creatorPeople, leadPerson] = await Promise.all([
      Promise.all(creators.map((creator) => getPersonDetails(creator.id))),
      lead ? getPersonDetails(lead.id) : null,
    ]);

    const shown = new Set([
      series.id,
      ...series.recommendations.map((entry) => entry.id),
    ]);
    const creator = await rowOf(
      creators.map((entry) => entry.name),
      creatorPeople.flatMap((result) =>
        result.success ? createdBy(result.data) : [],
      ),
      shown,
    );
    const star =
      lead && leadPerson?.success
        ? await rowOf([lead.name], starredIn(leadPerson.data), shown)
        : null;
    return { creator, star };
  } catch (error) {
    unstable_rethrow(error);
    report("Series neighbours read", error);
    return NONE;
  }
}

const GALLERY_SEASON_LIMIT = 40;
const GALLERY_STILL_LIMIT = 600;

export interface SeriesGallery {
  backdrops: string[];
  posters: string[];
}

const merge = (...lists: readonly (readonly string[])[]): string[] => [
  ...new Set(lists.flat()),
];

export async function getSeriesGallery(
  series: SeriesDetails,
): Promise<SeriesGallery> {
  const [images, seasons] = await Promise.all([
    getSeriesImages(series.id).catch(() => null),
    Promise.all(
      series.seasons
        .slice(0, GALLERY_SEASON_LIMIT)
        .map((season) =>
          getSeasonDetails(series.id, season.number).catch(() => null),
        ),
    ),
  ]);
  const own: MovieImages =
    images?.success && images.data.backdrops.length + images.data.posters.length
      ? images.data
      : series.images;
  const loaded = seasons.flatMap((result) =>
    result?.success ? [result.data] : [],
  );

  return {
    backdrops: merge(
      pathsOf(getGalleryImages(own)),
      loaded.flatMap((season) =>
        season.episodes.flatMap((episode) =>
          episode.stillPath ? [episode.stillPath] : [],
        ),
      ),
    ).slice(0, GALLERY_STILL_LIMIT),
    posters: merge(
      pathsOf(getPosterImages(own)),
      series.seasons.flatMap((season) =>
        season.posterPath ? [season.posterPath] : [],
      ),
    ),
  };
}

export async function getSeriesStats(
  tmdbId: number,
): Promise<SeriesStats | null> {
  try {
    const session = await getViewerSession();
    const [row] = await session.call("get_series_stats", {
      p_tmdb_id: tmdbId,
    });
    return row
      ? {
          liked: Number(row.liked),
          listed: Number(row.listed),
          watched: Number(row.watched),
        }
      : null;
  } catch (error) {
    unstable_rethrow(error);
    report("Series stats read", error);
    return null;
  }
}
