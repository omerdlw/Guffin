// The content pool. The simulation does not let every account roam all of TMDB:
// it fixes a pool of films and series, ranks it by heat (votes, with a lift for
// what came out recently) and lets everybody draw from it through a Zipf curve
// bent by taste. That is what makes a few titles (the ones everyone has seen)
// pile up thousands of logs, reviews and likes while the long tail stays quiet.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DAY } from "./time.mjs";
import { buildSeriesCatalog } from "./series-catalog.mjs";

const CACHE = resolve(import.meta.dirname, "../seed/.cache");

const decadeOf = (title) =>
  Math.floor(Number(title.release.slice(0, 4)) / 10) * 10;

// Heat is log(votes) with a lift for what is new: a film out for a month has
// few votes yet but is on everybody's mind. The lift fades over two years, so
// the long-loved titles (the ones with tens of thousands of votes) still lead.
function ranked(titles, clock, lift) {
  const scored = titles.map((title) => {
    const age = (clock.now - Date.parse(`${title.release}T12:00:00Z`)) / DAY;
    const fresh = Math.max(0, 1 - age / 700);
    return {
      score:
        Math.log10(2 + title.votes) + lift * fresh + title.popularity / 4000,
      title,
    };
  });
  scored.sort((a, b) => b.score - a.score || a.title.id - b.title.id);
  return scored.map(({ title }) => title);
}

function pools(titles) {
  const byGenre = new Map();
  const byDecade = new Map();
  for (const title of titles) {
    const decade = decadeOf(title);
    if (!byDecade.has(decade)) byDecade.set(decade, []);
    byDecade.get(decade).push(title);
    for (const genre of title.genres) {
      if (!byGenre.has(genre)) byGenre.set(genre, []);
      byGenre.get(genre).push(title);
    }
  }
  return { byDecade, byGenre, mood: new Map() };
}

export async function buildWorld({
  clock,
  moviePool = 9000,
  seriesPool = 2600,
}) {
  const allMovies = JSON.parse(
    readFileSync(resolve(CACHE, "catalog.json"), "utf8"),
  );
  const allSeries = await buildSeriesCatalog();

  const recentFrom = new Date(clock.now - 900 * DAY).toISOString().slice(0, 10);
  const recentMovies = allMovies.filter(
    (film) => film.release >= recentFrom && film.votes >= 25,
  );
  const core = allMovies.slice(
    0,
    Math.max(0, moviePool - Math.min(recentMovies.length, 1400)),
  );
  const chosen = new Map(core.map((film) => [film.id, film]));
  for (const film of recentMovies
    .sort((a, b) => b.votes - a.votes)
    .slice(0, 1400))
    chosen.set(film.id, film);
  const movies = ranked([...chosen.values()], clock, 0.6);
  const series = ranked(allSeries.slice(0, seriesPool), clock, 0.5);

  movies.forEach((film, index) => {
    film.idx = index;
    film.kind = "movie";
    film.releasedMs = Date.parse(`${film.release}T12:00:00Z`);
  });
  series.forEach((show, index) => {
    show.idx = index;
    show.kind = "series";
    show.releasedMs = Date.parse(`${show.release}T12:00:00Z`);
    show.aired = show.seasons.reduce((sum, season) => sum + season.episodes, 0);
  });

  return {
    movies,
    moviesById: new Map(movies.map((film) => [film.id, film])),
    moviePools: pools(movies),
    series,
    seriesById: new Map(series.map((show) => [show.id, show])),
    seriesPools: pools(series),
  };
}
