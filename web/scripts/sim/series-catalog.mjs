// The series half of the simulation's content pool, fetched from TMDB once and
// cached in scripts/seed/.cache/series.json. Unlike the film catalog every
// series carries its seasons and episode counts, because the series log is a
// "watched up to S·E" cursor and the simulation has to walk it honestly.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { required } from "../seed/lib/env.mjs";

const CACHE_DIR = resolve(import.meta.dirname, "../seed/.cache");
export const SERIES_PATH = resolve(CACHE_DIR, "series.json");

const API = "https://api.themoviedb.org/3";
const TMDB_PATH = /^\/[A-Za-z0-9._-]{1,200}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// TMDB's TV genres folded onto the film genre ids the taste model speaks.
const TV_TO_FILM = {
  10759: [28, 12],
  10762: [10751, 16],
  10765: [878, 14],
  10768: [10752, 36],
};
const DROPPED = new Set([10763, 10764, 10766, 10767]);

export function filmGenres(ids) {
  const out = new Set();
  for (const id of ids ?? []) {
    if (DROPPED.has(id)) continue;
    for (const mapped of TV_TO_FILM[id] ?? [id]) out.add(mapped);
  }
  return [...out];
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function get(token, path, params = {}, attempt = 1) {
  const url = new URL(`${API}${path}`);
  url.search = new URLSearchParams({
    include_adult: "false",
    language: "en-US",
    ...Object.fromEntries(
      Object.entries(params).map(([key, value]) => [key, String(value)]),
    ),
  }).toString();
  let response;
  try {
    response = await fetch(url, {
      headers: { accept: "application/json", authorization: `Bearer ${token}` },
    });
  } catch (error) {
    if (attempt < 6) {
      await sleep(800 * attempt);
      return get(token, path, params, attempt + 1);
    }
    throw error;
  }
  if ((response.status === 429 || response.status >= 500) && attempt < 8) {
    await sleep(1000 * attempt);
    return get(token, path, params, attempt + 1);
  }
  if (response.status === 404 || response.status === 422) return null;
  if (!response.ok) throw new Error(`TMDB ${response.status} ${path}`);
  return response.json();
}

function queries() {
  const out = [];
  const add = (params, pages) => {
    for (let page = 1; page <= pages; page += 1) out.push({ ...params, page });
  };
  add({ sort_by: "vote_count.desc" }, 120);
  add({ sort_by: "popularity.desc", "vote_count.gte": 60 }, 60);
  add({ sort_by: "vote_average.desc", "vote_count.gte": 300 }, 25);
  const thisYear = new Date().getFullYear();
  for (let year = thisYear - 12; year <= thisYear; year += 1) {
    add(
      {
        first_air_date_year: year,
        sort_by: "vote_count.desc",
        "vote_count.gte": 30,
      },
      8,
    );
  }
  for (const language of [
    "ja",
    "ko",
    "fr",
    "es",
    "de",
    "tr",
    "it",
    "sv",
    "da",
    "hi",
    "zh",
  ]) {
    add(
      {
        sort_by: "vote_count.desc",
        "vote_count.gte": 40,
        with_original_language: language,
      },
      6,
    );
  }
  for (const genre of [16, 18, 35, 80, 99, 9648, 10759, 10765, 10768, 10751]) {
    add(
      { sort_by: "vote_count.desc", "vote_count.gte": 80, with_genres: genre },
      8,
    );
  }
  return out;
}

function toSeries(raw, today) {
  const title = String(raw.name || raw.original_name || "").trim();
  if (!raw.id || !title || title.length > 300) return null;
  if (!TMDB_PATH.test(raw.poster_path ?? "")) return null;
  if (!ISO_DATE.test(raw.first_air_date ?? "") || raw.first_air_date > today)
    return null;
  return {
    backdrop: TMDB_PATH.test(raw.backdrop_path ?? "")
      ? raw.backdrop_path
      : null,
    genres: filmGenres(raw.genre_ids),
    id: raw.id,
    language: raw.original_language ?? null,
    popularity: Number(raw.popularity) || 0,
    poster: raw.poster_path,
    rawGenres: raw.genre_ids ?? [],
    release: raw.first_air_date,
    title,
    voteAverage: Number(raw.vote_average) || null,
    votes: Number(raw.vote_count) || 0,
  };
}

async function withSeasons(token, series, today) {
  const detail = await get(token, `/tv/${series.id}`);
  if (!detail) return null;
  const seasons = (detail.seasons ?? [])
    .filter((season) => season.season_number >= 1 && season.episode_count > 0)
    .map((season) => ({
      air: ISO_DATE.test(season.air_date ?? "") ? season.air_date : null,
      episodes: season.episode_count,
      number: season.season_number,
    }))
    .filter((season) => season.air && season.air <= today);
  const episodes = seasons.reduce((sum, season) => sum + season.episodes, 0);
  if (seasons.length === 0 || episodes < 2 || episodes > 1500) return null;
  return {
    ...series,
    ended: detail.status === "Ended" || detail.status === "Canceled",
    episodes,
    runtime: Array.isArray(detail.episode_run_time)
      ? (detail.episode_run_time[0] ?? null)
      : null,
    seasons,
  };
}

export async function buildSeriesCatalog({
  refresh = false,
  limit = 3500,
} = {}) {
  if (!refresh && existsSync(SERIES_PATH)) {
    return JSON.parse(readFileSync(SERIES_PATH, "utf8"));
  }
  const token = required("TMDB_READ_ACCESS_TOKEN");
  const today = new Date().toISOString().slice(0, 10);
  const pending = queries();
  const found = new Map();
  let pages = 0;

  async function crawl() {
    while (pending.length > 0) {
      const params = pending.shift();
      const body = await get(token, "/discover/tv", params);
      for (const raw of body?.results ?? []) {
        const series = toSeries(raw, today);
        if (series && !found.has(series.id)) found.set(series.id, series);
      }
      pages += 1;
      if (pages % 50 === 0)
        console.log(`  series discover: ${pages} pages, ${found.size} series`);
    }
  }
  await Promise.all(Array.from({ length: 8 }, crawl));

  const ranked = [...found.values()]
    .sort((a, b) => b.votes - a.votes)
    .slice(0, limit * 1.15);
  const queue = [...ranked];
  const catalog = [];
  let done = 0;
  async function detail() {
    while (queue.length > 0) {
      const series = queue.shift();
      const full = await withSeasons(token, series, today);
      if (full) catalog.push(full);
      done += 1;
      if (done % 200 === 0)
        console.log(`  series detail: ${done}/${ranked.length}`);
    }
  }
  await Promise.all(Array.from({ length: 8 }, detail));

  catalog.sort((a, b) => b.votes - a.votes || a.id - b.id);
  const final = catalog.slice(0, limit);
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(SERIES_PATH, JSON.stringify(final));
  return final;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const refresh = process.argv.includes("--refresh");
  const catalog = await buildSeriesCatalog({ refresh });
  const episodes = catalog.reduce((sum, s) => sum + s.episodes, 0);
  console.log(
    `series catalog: ${catalog.length} series, ${episodes.toLocaleString()} episodes, ` +
      `median ${catalog[Math.floor(catalog.length / 2)]?.episodes} episodes each`,
  );
  console.log(
    "top:",
    catalog
      .slice(0, 8)
      .map((s) => s.title)
      .join(" · "),
  );
}
