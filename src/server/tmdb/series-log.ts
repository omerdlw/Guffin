import "server-only";
import { getSeasonDetails, getSeriesDetails } from "./client";

export interface AiredEpisode {
  airDate: string;
  episode: number;
  season: number;
}

const SEASON_BATCH = 8;
const TMDB_PATH = /^\/[A-Za-z0-9._-]{1,200}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface AiredEpisodeCard {
  airDate: string;
  name: string;
  number: number;
  still: string | null;
}

export interface AiredSeason {
  episodes: AiredEpisodeCard[];
  name: string;
  season: number;
  still: string | null;
}

/**
 * Every season a viewer can mark, with its aired episodes: season 1 onwards
 * (specials never count), aired on or before `today`, in watch order. A season
 * with nothing aired is left out. Null when TMDB can't say.
 */
export async function getAiredSeasons(
  seriesId: number,
  today = new Date().toISOString().slice(0, 10),
): Promise<AiredSeason[] | null> {
  const series = await getSeriesDetails(seriesId);
  if (!series.success) return null;

  const numbers = series.data.seasons.map((season) => season.number);
  const found: AiredSeason[] = [];
  for (let i = 0; i < numbers.length; i += SEASON_BATCH) {
    const batch = await Promise.all(
      numbers
        .slice(i, i + SEASON_BATCH)
        .map((number) => getSeasonDetails(seriesId, number)),
    );
    for (const season of batch) {
      if (!season.success) return null;
      const aired = season.data.episodes
        .filter(
          (episode) =>
            episode.number >= 1 && episode.airDate && episode.airDate <= today,
        )
        .sort((a, b) => a.number - b.number);
      if (aired.length === 0) continue;
      const best = [...aired]
        .filter((episode) => episode.stillPath)
        .sort((a, b) => b.voteAverage - a.voteAverage)[0];
      found.push({
        episodes: aired.map((episode) => ({
          airDate: episode.airDate!,
          name: episode.name,
          number: episode.number,
          still: episode.stillPath,
        })),
        name: season.data.name,
        season: season.data.number,
        still: best?.stillPath ?? null,
      });
    }
  }
  return found.sort((a, b) => a.season - b.season);
}

/** The same episodes as a flat watch-order list. */
export async function getAiredEpisodes(
  seriesId: number,
  today?: string,
): Promise<AiredEpisode[] | null> {
  const seasons = await getAiredSeasons(seriesId, today);
  return (
    seasons?.flatMap((season) =>
      season.episodes.map((episode) => ({
        airDate: episode.airDate,
        episode: episode.number,
        season: season.season,
      })),
    ) ?? null
  );
}

export function seriesSnapshot(series: {
  backdropPath: string | null;
  firstAirDate: string | null;
  genres: { id: number }[];
  originalTitle: string | null;
  posterPath: string | null;
  title: string;
  voteAverage?: number | null;
}) {
  const path = (value: string | null) =>
    value && TMDB_PATH.test(value) ? value : null;
  return {
    backdropPath: path(series.backdropPath),
    firstAirDate:
      series.firstAirDate && ISO_DATE.test(series.firstAirDate)
        ? series.firstAirDate
        : null,
    payload: {
      genre_ids: series.genres.map((genre) => genre.id),
      vote_average: series.voteAverage ?? null,
    },
    posterPath: path(series.posterPath),
    title: (
      series.title.trim() ||
      series.originalTitle?.trim() ||
      "Untitled"
    ).slice(0, 300),
  };
}
