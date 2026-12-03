export interface MovieKeyword {
  id: number;
  name: string;
}

export interface RankedFilm {
  id: number;
  title: string;
  posterPath: string | null;
  releaseYear: number | null;
  genreIds: readonly number[];
  originalLanguage: string | null;
  voteAverage: number | null;
  voteCount: number;
}

export interface SimilarSource {
  id: number;
  genreIds: readonly number[];
  keywords: readonly MovieKeyword[];
  originalLanguage: string | null;
  releaseYear: number | null;
}

export interface KeywordPage {
  keyword: MovieKeyword;
  results: readonly RankedFilm[];
  total: number;
}

const SIMILAR = Object.freeze({
  probe: 16,
  pool: 30,
  limit: 12,
  min: 4,
  corpus: 30_000,
});

const COMMON_SHARE = 1 / 20;
const PLACE_WEIGHT = 0.4;
const FACT_WEIGHT = 0.25;
const PRODUCTION_FACTS: ReadonlySet<string> = new Set([
  "aftercreditsstinger",
  "duringcreditsstinger",
  "based on novel or book",
  "based on comic",
  "based on manga",
  "based on play or musical",
  "based on short story",
  "based on true story",
  "based on video game",
  "based on tv series",
  "biography",
  "remake",
  "sequel",
  "prequel",
  "woman director",
  "live action remake",
  "anime",
  "black and white",
  "independent film",
  "3d",
]);

const WEIGHTS = Object.freeze({
  keywords: 0.65,
  tmdb: 0.2,
  era: 0.075,
  language: 0.075,
});
const GENRE_FLOOR = 0.4;
const KEYWORD_SCALE = 2.5;
const ERA_YEARS = 30;
const QUALITY_FLOOR = 0.6;
const QUALITY_VOTES = 3.5;
const QUALITY_RATING = 7;
const TMDB_DECAY = 5;
const FALLBACK_GENRES = 0.5;
const FORM_GENRES = [16, 99] as const;
const FORM_MISMATCH = 0.5;
const RELATIVE_FLOOR = 0.5;
const FLOOR_RANK = 2;

function formMatch(a: readonly number[], b: readonly number[]): number {
  return FORM_GENRES.every((form) => a.includes(form) === b.includes(form))
    ? 1
    : FORM_MISMATCH;
}

const SEQUEL_MARK =
  /^(?:\d+|[ivx]+|part|chapter|movie|vol\.?|episode|the|a|an|of|and|in|on)$/;
const STEM_WORDS = 1;

function onePerSeries<T extends { title: string }>(films: readonly T[]): T[] {
  const stems = new Set<string>();
  return films.filter((film) => {
    const stem = seriesStem(film.title);
    if (!stem) return true;
    if (stems.has(stem)) return false;
    stems.add(stem);
    return true;
  });
}

export function seriesStem(title: string): string {
  const head = title.toLowerCase().split(/:| - | – /)[0] ?? "";
  return head
    .split(/\s+/)
    .filter((word) => word && !SEQUEL_MARK.test(word))
    .slice(0, STEM_WORDS)
    .join(" ");
}

function keywordFactor(name: string): number {
  const label = name.toLowerCase();
  if (PRODUCTION_FACTS.has(label)) return FACT_WEIGHT;
  return label.includes(", ") ? PLACE_WEIGHT : 1;
}

export function keywordWeight(
  keyword: MovieKeyword,
  total: number,
  corpus = SIMILAR.corpus,
): number {
  const films = Math.max(1, total);
  if (films > corpus * COMMON_SHARE) return 0;
  return Math.log(corpus / films) * keywordFactor(keyword.name);
}

function themeWeights(
  source: SimilarSource,
  pages: readonly KeywordPage[],
): Map<number, number> {
  const weights = new Map<number, number>();
  for (const page of pages)
    weights.set(page.keyword.id, keywordWeight(page.keyword, page.total));
  const probed = [...weights.values()]
    .filter((w) => w > 0)
    .sort((a, b) => a - b);
  const median = probed[Math.floor(probed.length / 2)] ?? 1;
  for (const keyword of source.keywords)
    if (!weights.has(keyword.id))
      weights.set(keyword.id, median * keywordFactor(keyword.name));
  return weights;
}

function genreOverlap(a: readonly number[], b: readonly number[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const set = new Set(a);
  const shared = b.filter((id) => set.has(id)).length;
  return shared / new Set([...a, ...b]).size;
}

interface Candidate {
  film: RankedFilm;
  seed: number;
  tmdb: number;
  tmdbRank: number;
}

export function gatherCandidates(
  source: SimilarSource,
  pages: readonly KeywordPage[],
  recommendations: readonly RankedFilm[],
  exclude: ReadonlySet<number>,
  pool = SIMILAR.pool,
): Candidate[] {
  const weights = themeWeights(source, pages);
  const median =
    [...weights.values()].sort((a, b) => a - b)[Math.floor(weights.size / 2)] ??
    1;
  const candidates = new Map<number, Candidate>();
  const take = (film: RankedFilm) => {
    if (film.id === source.id || exclude.has(film.id) || !film.posterPath)
      return null;
    let candidate = candidates.get(film.id);
    if (!candidate) {
      candidate = { film, seed: 0, tmdb: 0, tmdbRank: Infinity };
      candidates.set(film.id, candidate);
    }
    return candidate;
  };
  for (const page of pages) {
    const weight = weights.get(page.keyword.id) ?? 0;
    if (weight === 0) continue;
    for (const film of page.results) {
      const candidate = take(film);
      if (candidate) candidate.seed += weight;
    }
  }
  recommendations.forEach((film, rank) => {
    const candidate = take(film);
    if (!candidate) return;
    candidate.tmdb = 1 / (1 + rank / TMDB_DECAY);
    candidate.tmdbRank = rank;
    candidate.seed += candidate.tmdb * median;
  });

  return [...candidates.values()]
    .filter(
      (c) =>
        source.genreIds.length === 0 ||
        genreOverlap(source.genreIds, c.film.genreIds) > 0,
    )
    .sort(bySeed)
    .slice(0, pool);
}

function bySeed(a: Candidate, b: Candidate): number {
  return (
    b.seed - a.seed ||
    b.film.voteCount - a.film.voteCount ||
    a.film.id - b.film.id
  );
}

function quality(film: RankedFilm): number {
  const known = Math.min(1, Math.log10(1 + film.voteCount) / QUALITY_VOTES);
  const liked = Math.min(1, (film.voteAverage ?? 0) / QUALITY_RATING);
  return QUALITY_FLOOR + (1 - QUALITY_FLOOR) * known * liked;
}

export interface SimilarFilm extends RankedFilm {
  score: number;
  shared: string[];
}

export function rankSimilar(
  source: SimilarSource,
  pages: readonly KeywordPage[],
  candidates: readonly Candidate[],
  candidateKeywords: ReadonlyMap<number, readonly MovieKeyword[]>,
  limit = SIMILAR.limit,
): SimilarFilm[] {
  const weights = themeWeights(source, pages);
  const total = [...weights.values()].reduce((sum, w) => sum + w, 0);
  const sourceSize = Math.max(1, source.keywords.length);

  const scored: SimilarFilm[] = [];
  for (const { film, tmdb } of candidates) {
    const own = candidateKeywords.get(film.id) ?? [];
    const shared = own
      .map((keyword) => ({ keyword, weight: weights.get(keyword.id) ?? 0 }))
      .filter((s) => s.weight > 0)
      .sort((a, b) => b.weight - a.weight);
    if (!(shared.length >= 2 || (shared.length === 1 && tmdb > 0))) continue;

    const sharedWeight = shared.reduce((sum, s) => sum + s.weight, 0);
    const breadth = Math.max(1, Math.sqrt(own.length / sourceSize));
    const themes =
      total > 0
        ? Math.min(1, (KEYWORD_SCALE * sharedWeight) / total / breadth)
        : 0;
    const era =
      source.releaseYear && film.releaseYear
        ? Math.exp(-Math.abs(film.releaseYear - source.releaseYear) / ERA_YEARS)
        : 0;
    const language =
      source.originalLanguage &&
      film.originalLanguage === source.originalLanguage
        ? 1
        : 0;
    const genres =
      GENRE_FLOOR +
      (1 - GENRE_FLOOR) * genreOverlap(source.genreIds, film.genreIds);
    const raw =
      (WEIGHTS.keywords * themes +
        WEIGHTS.tmdb * tmdb +
        WEIGHTS.era * era +
        WEIGHTS.language * language) *
      genres;
    scored.push({
      ...film,
      score: raw * quality(film) * formMatch(source.genreIds, film.genreIds),
      shared: shared.map((s) => s.keyword.name),
    });
  }

  scored.sort(
    (a, b) => b.score - a.score || b.voteCount - a.voteCount || a.id - b.id,
  );
  const anchor = scored[Math.min(FLOOR_RANK, scored.length - 1)]?.score ?? 0;
  const floor = anchor * RELATIVE_FLOOR;
  const row = onePerSeries(scored.filter((film) => film.score >= floor)).slice(
    0,
    limit,
  );
  if (row.length >= SIMILAR.min) return row;

  const taken = new Set(row.map((film) => film.id));
  const fallback = candidates
    .filter(
      (c) =>
        c.tmdb > 0 &&
        !taken.has(c.film.id) &&
        genreOverlap(source.genreIds, c.film.genreIds) >= FALLBACK_GENRES,
    )
    .sort((a, b) => a.tmdbRank - b.tmdbRank)
    .map((c) => ({ ...c.film, score: 0, shared: [] }));
  return [...row, ...fallback].slice(0, limit);
}

export function probeKeywords(source: SimilarSource): MovieKeyword[] {
  return source.keywords.slice(0, SIMILAR.probe);
}

export interface CareerFilm {
  id: number;
  title: string;
  posterPath: string | null;
  releaseYear: number | null;
  voteAverage: number | null;
  voteCount: number;
}

const CAREER_PRIOR = Object.freeze({ votes: 200, rating: 6.5 });
const CAREER_MIN_SHARE = 0.03;
const CAREER_MIN_VOTES = 20;

function careerRating(film: CareerFilm): number {
  const votes = film.voteCount;
  return (
    (votes * (film.voteAverage ?? 0) +
      CAREER_PRIOR.votes * CAREER_PRIOR.rating) /
    (votes + CAREER_PRIOR.votes)
  );
}

export function rankCareerFilms(
  films: readonly CareerFilm[],
  exclude: ReadonlySet<number>,
  limit = SIMILAR.limit,
): CareerFilm[] {
  const most = films.reduce((max, film) => Math.max(max, film.voteCount), 0);
  const floor = Math.max(CAREER_MIN_VOTES, most * CAREER_MIN_SHARE);
  const unique = new Map<number, CareerFilm>();
  for (const film of films)
    if (film.posterPath && film.voteCount >= floor && !exclude.has(film.id))
      unique.set(film.id, film);
  return onePerSeries(
    [...unique.values()].sort(
      (a, b) =>
        careerRating(b) - careerRating(a) ||
        b.voteCount - a.voteCount ||
        a.id - b.id,
    ),
  ).slice(0, limit);
}
