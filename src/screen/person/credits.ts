import {
  type PersonCastCredit,
  type PersonCrewCredit,
  type PersonDetails,
  type PersonExternalIds,
  type PersonImage,
  type PersonSeriesCastCredit,
  type PersonSeriesCrewCredit,
  tmdbImageUrl,
} from "@/lib/tmdb";
import {
  type Chapter,
  type PersonFilm,
  type PersonSeries,
  SIGNATURE_COUNT,
  type SocialLink,
  toRoman,
} from "./model";
import { pluralize } from "@/lib/format";

type SourceCredit = PersonCastCredit | PersonCrewCredit;

type CreditLike = Pick<
  SourceCredit,
  | "backdropPath"
  | "id"
  | "popularity"
  | "posterPath"
  | "releaseDate"
  | "releaseYear"
  | "title"
  | "voteCount"
>;

const PERSON_GALLERY_LIMIT = 18;

const PERSON_BACKDROP_LIMIT = 12;

const PERSON_BACKDROP_MIN_VOTES = 50;

const BIO_CLAMP_LENGTH = 300;

const BIO_EXCERPT = 640;

const DIRECTING = /^(?:co-)?director$/i;

const NOT_A_REAL_ROLE = /uncredited|cameo|self|archive/i;

const SOCIAL_SOURCES: readonly {
  icon: string;
  id: (ids: PersonExternalIds) => string | null;
  key: string;
  label: string;
  pattern: RegExp;
  url: (id: string) => string;
}[] = [
  {
    icon: "simple-icons:imdb",
    id: (ids) => ids.imdbId,
    key: "imdb",
    label: "IMDb",
    pattern: /^nm\d+$/,
    url: (id) => `https://www.imdb.com/name/${id}/`,
  },
  {
    icon: "simple-icons:instagram",
    id: (ids) => ids.instagramId,
    key: "instagram",
    label: "Instagram",
    pattern: /^[A-Za-z0-9._]{1,30}$/,
    url: (id) => `https://www.instagram.com/${id}/`,
  },
  {
    icon: "simple-icons:x",
    id: (ids) => ids.twitterId,
    key: "twitter",
    label: "Twitter",
    pattern: /^[A-Za-z0-9_]{1,15}$/,
    url: (id) => `https://twitter.com/${id}`,
  },
  {
    icon: "simple-icons:facebook",
    id: (ids) => ids.facebookId,
    key: "facebook",
    label: "Facebook",
    pattern: /^[A-Za-z0-9.]{1,50}$/,
    url: (id) => `https://www.facebook.com/${id}`,
  },
  {
    icon: "simple-icons:tiktok",
    id: (ids) => ids.tiktokId,
    key: "tiktok",
    label: "TikTok",
    pattern: /^[A-Za-z0-9._]{1,24}$/,
    url: (id) => `https://www.tiktok.com/@${id}`,
  },
  {
    icon: "simple-icons:youtube",
    id: (ids) => ids.youtubeId,
    key: "youtube",
    label: "YouTube",
    pattern: /^[A-Za-z0-9._-]{1,100}$/,
    url: (id) => `https://www.youtube.com/@${id}`,
  },
  {
    icon: "simple-icons:wikidata",
    id: (ids) => ids.wikidataId,
    key: "wikidata",
    label: "Wikidata",
    pattern: /^Q\d+$/,
    url: (id) => `https://www.wikidata.org/wiki/${id}`,
  },
];

const byImpact = (a: PersonFilm, b: PersonFilm) =>
  b.impact - a.impact || a.title.localeCompare(b.title);

const byDate = (a: PersonFilm, b: PersonFilm) =>
  (a.date ?? "").localeCompare(b.date ?? "") || byImpact(a, b);

function describeCredits(
  cast: readonly { character: string | null }[],
  crew: readonly { department: string | null; job: string | null }[],
): string | null {
  const parts: string[] = [];
  if (cast.length > 0) {
    const characters = [
      ...new Set(cast.map((c) => c.character).filter(Boolean)),
    ];
    parts.push(
      characters.length > 0 ? `as ${characters.join(" / ")}` : "Actor",
    );
  }
  const jobs = [
    ...new Set(crew.map((c) => c.job ?? c.department).filter(Boolean)),
  ];
  if (jobs.length > 0) parts.push(jobs.join(", "));
  return parts.length > 0 ? parts.join(" · ") : null;
}

function backdropScore(credit: SourceCredit, kind: "cast" | "crew"): number {
  let weight: number;
  if (kind === "cast") {
    const { order, character } = credit as PersonCastCredit;
    weight = order === 0 ? 1.6 : order <= 2 ? 1.3 : order <= 5 ? 1 : 0.7;
    if (order > 10) weight = 0.3;
    if (character && NOT_A_REAL_ROLE.test(character)) weight *= 0.2;
  } else {
    weight = (credit as PersonCrewCredit).job === "Director" ? 1.3 : 0.5;
  }
  const impact =
    Math.log10(Math.max(1, credit.voteCount)) * 25 +
    Math.log10(Math.max(1, credit.popularity)) * 10;
  return impact * weight;
}

function signatureScore(credit: SourceCredit, kind: "cast" | "crew"): number {
  let weight = 1;
  if (kind === "cast") {
    const { order, character } = credit as PersonCastCredit;
    weight = order <= 2 ? 1 : order <= 5 ? 0.9 : order <= 10 ? 0.75 : 0.4;
    if (character && NOT_A_REAL_ROLE.test(character)) weight *= 0.2;
  }
  return Math.log10(Math.max(1, credit.voteCount)) * weight;
}

/** Whether a credit is the work this person is known for: acting for an
 * actor (a real part, not a cameo or archive footage), directing for a
 * director, the department itself for anyone else. */
function primaryCast(person: PersonDetails, credit: PersonCastCredit) {
  return (
    person.knownForDepartment === "Acting" &&
    !(credit.character && NOT_A_REAL_ROLE.test(credit.character))
  );
}

function primaryCrew(person: PersonDetails, credit: PersonCrewCredit) {
  if (person.knownForDepartment === "Directing") {
    return credit.job !== null && DIRECTING.test(credit.job);
  }
  return (
    person.knownForDepartment !== "Acting" &&
    credit.department === person.knownForDepartment
  );
}

/** Whether the page is about a director, and so shows a filmography. */
export function isDirector(person: PersonDetails): boolean {
  return person.knownForDepartment === "Directing";
}

/** The films a person is known for, in the one capacity they are known by. */
export function getFilms(person: PersonDetails): PersonFilm[] {
  type Entry = {
    cast: PersonCastCredit[];
    crew: PersonCrewCredit[];
    title: CreditLike;
  };
  const build = (all: boolean) => {
    const titles = new Map<number, Entry>();
    const entry = (title: CreditLike) => {
      let found = titles.get(title.id);
      if (!found) {
        found = { cast: [], crew: [], title };
        titles.set(title.id, found);
      }
      return found;
    };
    person.credits.cast
      .filter((c) => all || primaryCast(person, c))
      .forEach((c) => entry(c).cast.push(c));
    person.credits.crew
      .filter((c) => all || primaryCrew(person, c))
      .forEach((c) => entry(c).crew.push(c));
    return titles;
  };
  let titles = build(false);
  if (titles.size === 0) titles = build(true);

  return [...titles.values()].map(({ cast, crew, title }) => ({
    backdropPath: title.backdropPath,
    date: title.releaseDate,
    detail: describeCredits(cast, crew),
    id: title.id,
    impact: title.voteCount,
    key: String(title.id),
    posterPath: title.posterPath,
    title: title.title,
    year: title.releaseYear,
  }));
}

const released = (film: PersonFilm, today: string) =>
  film.year !== null && film.date !== null && film.date <= today;

export function getReleased(
  films: readonly PersonFilm[],
  now: Date = new Date(),
): PersonFilm[] {
  const today = now.toISOString().slice(0, 10);
  return films.filter((film) => released(film, today)).sort(byDate);
}

export function getChapters(
  films: readonly PersonFilm[],
  now: Date = new Date(),
): Chapter[] {
  const today = now.toISOString().slice(0, 10);
  const decades = new Map<number, PersonFilm[]>();
  const next: PersonFilm[] = [];

  for (const film of films) {
    if (!film.posterPath) continue;
    if (!released(film, today)) {
      next.push(film);
      continue;
    }
    const decade = Math.floor(film.year! / 10) * 10;
    decades.set(decade, [...(decades.get(decade) ?? []), film]);
  }

  const chapters: Chapter[] = [...decades.entries()]
    .sort(([a], [b]) => a - b)
    .map(([decade, members], index) => {
      const ranked = [...members].sort(byImpact);
      return {
        films: ranked,
        key: String(decade),
        label: `${decade}s`,
        lead: ranked[0] ?? null,
        numeral: toRoman(index + 1),
      };
    });

  if (next.length > 0) {
    chapters.push({
      films: [...next].sort(
        (a, b) =>
          Number(a.date === null) - Number(b.date === null) || byDate(a, b),
      ),
      key: "next",
      label: "Next",
      lead: null,
      numeral: toRoman(chapters.length + 1),
    });
  }
  return chapters;
}

function signaturePool(person: PersonDetails): {
  kind: "cast" | "crew";
  pool: SourceCredit[];
} {
  const crew = person.credits.crew.filter(
    (credit) =>
      credit.department === person.knownForDepartment &&
      (person.knownForDepartment !== "Directing" ||
        (credit.job !== null && DIRECTING.test(credit.job))),
  );
  return person.knownForDepartment === "Acting" || crew.length === 0
    ? { kind: "cast", pool: person.credits.cast }
    : { kind: "crew", pool: crew };
}

export function signatureTitle(person: PersonDetails): string {
  return signaturePool(person).kind === "cast"
    ? "Signature roles"
    : "Signature films";
}

export function getSignature(
  person: PersonDetails,
  limit = SIGNATURE_COUNT,
): PersonFilm[] {
  const { kind, pool } = signaturePool(person);

  const best = new Map<number, { credit: SourceCredit; score: number }>();
  for (const credit of pool) {
    if (!credit.posterPath || credit.voteCount < PERSON_BACKDROP_MIN_VOTES) {
      continue;
    }
    const score = signatureScore(credit, kind);
    const known = best.get(credit.id);
    if (!known || score > known.score) best.set(credit.id, { credit, score });
  }

  return [...best.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ credit }) => ({
      backdropPath: credit.backdropPath,
      date: credit.releaseDate,
      detail:
        "character" in credit
          ? credit.character && !NOT_A_REAL_ROLE.test(credit.character)
            ? `as ${credit.character}`
            : null
          : credit.job && !DIRECTING.test(credit.job)
            ? credit.job
            : null,
      id: credit.id,
      impact: credit.voteCount,
      key: String(credit.id),
      posterPath: credit.posterPath,
      title: credit.title,
      year: credit.releaseYear,
    }));
}

export function getSocialLinks(ids: PersonExternalIds): SocialLink[] {
  return SOCIAL_SOURCES.flatMap((source) => {
    const id = source.id(ids);
    if (!id || !source.pattern.test(id)) return [];
    return [
      {
        icon: source.icon,
        key: source.key,
        label: source.label,
        url: source.url(id),
      },
    ];
  });
}

export function excerptBiography(
  biography: string,
  limit = BIO_EXCERPT,
): { text: string; truncated: boolean } {
  const whole = biography.trim();
  if (whole.length <= BIO_CLAMP_LENGTH)
    return { text: whole, truncated: false };

  const paragraph = whole.split(/\n{2,}/)[0].trim();
  const base = paragraph.length >= limit / 2 ? paragraph : whole;
  if (base.length <= limit) {
    return { text: base, truncated: base.length < whole.length };
  }

  const cut = base.slice(0, limit);
  const ends = [...cut.matchAll(/[.!?]["')\]]?(?=\s)/g)];
  const last = ends[ends.length - 1];
  if (last && last.index + last[0].length >= limit / 2) {
    return { text: cut.slice(0, last.index + last[0].length), truncated: true };
  }
  const space = cut.lastIndexOf(" ");
  return {
    text: `${cut.slice(0, space > 0 ? space : limit).replace(/[\s,;:.\-–—]+$/, "")}…`,
    truncated: true,
  };
}

export function countFilms(
  person: PersonDetails,
  now: Date = new Date(),
): number {
  return getReleased(getFilms(person), now).length;
}

function getBackdropPaths(
  person: PersonDetails,
  limit = PERSON_BACKDROP_LIMIT,
): string[] {
  const best = new Map<number, { path: string; score: number }>();
  const consider = (credit: SourceCredit, kind: "cast" | "crew") => {
    if (!credit.backdropPath || credit.voteCount < PERSON_BACKDROP_MIN_VOTES) {
      return;
    }
    const score = backdropScore(credit, kind);
    const known = best.get(credit.id);
    if (!known || score > known.score) {
      best.set(credit.id, { path: credit.backdropPath, score });
    }
  };
  person.credits.cast.forEach((credit) => consider(credit, "cast"));
  person.credits.crew.forEach((credit) => consider(credit, "crew"));

  return [...best.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ path }) => path);
}

export function getBackdropPath(person: PersonDetails): string | null {
  return getBackdropPaths(person, 1)[0] ?? null;
}

export function personSwatch(
  backdropPath: string | null,
  photoPath: string | null,
): string | null {
  return (
    tmdbImageUrl("backdrop", backdropPath, "w300") ??
    tmdbImageUrl("profile", photoPath, "w185")
  );
}

export function getGalleryImages(
  person: PersonDetails,
  limit = PERSON_GALLERY_LIMIT,
): PersonImage[] {
  return [...person.images.profiles]
    .sort((a, b) => b.voteAverage - a.voteAverage || b.voteCount - a.voteCount)
    .slice(0, limit);
}

export interface KnownTitle {
  id: number;
  kind?: "movie" | "series";
  posterPath: string;
  title: string;
}

export function getSeriesKnownFor(
  person: PersonDetails,
  kind: "cast" | "crew",
  skipId: number,
  limit: number,
): KnownTitle[] {
  const best = new Map<number, KnownTitle & { score: number }>();
  for (const credit of person.seriesCredits[kind]) {
    if (!credit.posterPath || credit.id === skipId) continue;
    const score = credit.voteCount * (credit.episodes >= 3 ? 1 : 0.4);
    const known = best.get(credit.id);
    if (known && known.score >= score) continue;
    best.set(credit.id, {
      id: credit.id,
      kind: "series",
      posterPath: credit.posterPath,
      score,
      title: credit.title,
    });
  }
  return [...best.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ score: _score, ...title }) => title);
}

export function getKnownFor(
  person: PersonDetails,
  kind: "cast" | "crew",
  skipId: number,
  limit: number,
): KnownTitle[] {
  const best = new Map<number, KnownTitle & { score: number }>();
  const consider = (credit: SourceCredit) => {
    if (!credit.posterPath || credit.id === skipId) return;
    const score = backdropScore(credit, kind);
    const known = best.get(credit.id);
    if (known && known.score >= score) return;
    best.set(credit.id, {
      id: credit.id,
      posterPath: credit.posterPath,
      score,
      title: credit.title,
    });
  };
  person.credits[kind].forEach(consider);

  return [...best.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ score: _score, ...title }) => title);
}

export function getSeries(person: PersonDetails): PersonSeries[] {
  type Entry = {
    cast: PersonSeriesCastCredit[];
    crew: PersonSeriesCrewCredit[];
    show: PersonSeriesCastCredit | PersonSeriesCrewCredit;
  };
  const shows = new Map<number, Entry>();
  const entry = (show: Entry["show"]) => {
    let found = shows.get(show.id);
    if (!found) {
      found = { cast: [], crew: [], show };
      shows.set(show.id, found);
    }
    return found;
  };
  person.seriesCredits.cast.forEach((credit) =>
    entry(credit).cast.push(credit),
  );
  person.seriesCredits.crew.forEach((credit) =>
    entry(credit).crew.push(credit),
  );

  return [...shows.values()]
    .filter(({ show }) => show.posterPath)
    .map(({ cast, crew, show }) => {
      const roles = describeCredits(cast, crew);
      const episodes = Math.max(
        0,
        ...cast.map((credit) => credit.episodes),
        ...crew.map((credit) => credit.episodes),
      );
      return {
        detail:
          [roles, episodes > 0 ? pluralize(episodes, "episode") : null]
            .filter(Boolean)
            .join(" · ") || null,
        id: show.id,
        impact: show.voteCount,
        posterPath: show.posterPath,
        title: show.title,
        year: show.firstAirYear,
      };
    })
    .sort((a, b) => b.impact - a.impact || a.title.localeCompare(b.title));
}
