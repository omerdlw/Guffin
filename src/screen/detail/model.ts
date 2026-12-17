import type { ReactNode } from "react";
import type { ModalContainerProps } from "@omerdlw/base-framework/modal";
import { headlineClass } from "@/design/tokens";
import type { KnownTitle } from "@/screen/person/credits";
import {
  type MovieDetails,
  type MovieImage,
  type MovieImages,
  tmdbImageUrl,
} from "@/lib/tmdb";
import { personHref } from "@/lib/site";
import { readable } from "@/motion/webgl/gl";
import { type MediaCardAspect } from "@/design/primitives/media-card";
export interface PersonEntry {
  id: number;
  name: string;
  profilePath: string | null;
  subtitle: string;
}

export interface CastModalProps<T> {
  close: (result?: unknown) => void;
  data: T;
  header: ModalContainerProps["header"];
}

export type PeopleModalData = {
  cast: PersonEntry[];
  crew: PersonEntry[];
  initialTab: "cast" | "crew";
};

export type VideoModalData = {
  key: string;
  name: string;
};

export type PeopleTab = "cast" | "crew";

export type KnownForMap = Record<
  PeopleTab,
  Record<number, readonly KnownTitle[]>
>;

export const FEATURED_PEOPLE = 5;

export const CAST_SEATS = [
  { order: 2, x: 0 },
  { order: 1, x: -27 },
  { order: 3, x: 27 },
  { order: 0, x: -42 },
  { order: 4, x: 42 },
] as const;

export const titleClass = (title: string) => headlineClass(title, TITLE_LIMITS);

export function uniqueById<T extends { id: number }>(items: readonly T[]): T[] {
  const seen = new Set<number>();
  return items.filter((item) => !seen.has(item.id) && !!seen.add(item.id));
}

export function getGalleryImages(images: MovieImages) {
  const clean = images.backdrops.filter((image) => !image.language);
  const lettered = images.backdrops.filter((image) => image.language);
  return [...clean.sort(byVotes), ...lettered.sort(byVotes)];
}

export function pickEntryBackdrop(
  movie: Pick<MovieDetails, "backdropPath" | "images">,
): string | null {
  const pool = movie.images.backdrops.filter((image) => !image.language);
  if (pool.length === 0) return movie.backdropPath;
  return pool[Math.floor(Math.random() * pool.length)]!.filePath;
}

/**
 * The picture a phone's hero shows. A poster with the title printed on it would
 * say the title twice; without a clean one the backdrop is used there too.
 */
export function pickPortrait(movie: Pick<MovieDetails, "images">) {
  const clean = movie.images.posters.filter((image) => !image.language);
  return clean.sort(byVotes)[0]?.filePath ?? null;
}

export function getPosterImages(images: MovieImages) {
  return [...images.posters].sort(byVotes);
}

export const pathsOf = (images: readonly MovieImage[]) =>
  images.map((image) => image.filePath);

export function getVideoTypes(movie: Pick<MovieDetails, "videos">): string[] {
  return [
    ...new Set(
      movie.videos.filter((v) => v.site === "YouTube").map((v) => v.type),
    ),
  ];
}

export function detailSwatch(
  backdropPath: string | null,
  posterPath: string | null,
): string | null {
  return (
    tmdbImageUrl("backdrop", backdropPath, "w300") ??
    tmdbImageUrl("poster", posterPath, "w185")
  );
}

export const readableUrl = (src: string | null) => (src ? readable(src) : null);

export function peopleTabs(
  cast: readonly PersonEntry[],
  crew: readonly PersonEntry[],
): { key: PeopleTab; label: string }[] {
  return [
    ...(cast.length ? [{ key: "cast" as const, label: "Cast" }] : []),
    ...(crew.length ? [{ key: "crew" as const, label: "Crew" }] : []),
  ];
}

export const CAST = {
  section: "relative z-11 flex w-full flex-col",
  stack: "cast-stack relative isolate z-1 flex w-full @container",
  seat: "cast-seat relative min-w-0 px-[0.5cqi] first:ps-0 last:pe-0",
  holder: "relative size-full",
  foot: "cast-foot",
  roll: "flex min-w-0 flex-wrap items-baseline justify-center gap-x-2.5 gap-y-1 text-center uppercase",
} as const;

export interface WallPicture {
  crossOrigin?: "anonymous";
  full: string | null;
  path: string;
  sizes?: string;
  src: string | null;
  srcSet?: string;
}

export interface WallSet {
  aspect: MediaCardAspect;
  key: string;
  label: string;
  noun: string;
  pictures: WallPicture[];
  pickable: boolean;
}

export interface FactName {
  href?: string;
  image?: string | null;
  text: string;
}

export interface Fact {
  label: string;
  value: (index: number) => ReactNode;
}

export const WALL_SIZES: Record<"poster" | "video", string> = {
  poster:
    "(min-width: 1536px) 12vw, (min-width: 1024px) 16vw, (min-width: 640px) 25vw, 33vw",
  video:
    "(min-width: 1536px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
};

export function formatReleaseDate(date: string | null): string | null {
  if (!date) return null;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(parsed.getTime())
    ? null
    : RELEASE_DATE_FORMAT.format(parsed);
}

export const toFactName = (person: {
  id: number;
  name: string;
  profilePath?: string | null;
}): FactName => ({
  href: personHref(person.id),
  image: tmdbImageUrl("profile", person.profilePath, "h632"),
  text: person.name,
});

export function toPersonEntries(movie: Pick<MovieDetails, "credits">): {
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

export function runtimeLabel(minutes: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export const TITLE_LIMITS = [26, 37, 49] as const;

const byVotes = (a: MovieImage, b: MovieImage) =>
  b.voteAverage - a.voteAverage || b.voteCount - a.voteCount;

const RELEASE_DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
});

function getCast(movie: Pick<MovieDetails, "credits">) {
  return uniqueById([...movie.credits.cast].sort((a, b) => a.order - b.order));
}

function getCrew(movie: Pick<MovieDetails, "credits">): PersonEntry[] {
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
