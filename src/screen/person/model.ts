import type { PersonDetails } from "@/lib/tmdb";
import { pluralize } from "@/lib/format";

export interface PersonFilm {
  /** A still from the film, for the films a person is known for. */
  backdropPath?: string | null;
  date: string | null;
  detail: string | null;
  id: number;
  impact: number;
  key: string;
  posterPath: string | null;
  title: string;
  year: number | null;
}

export interface PersonSeries {
  detail: string | null;
  id: number;
  impact: number;
  posterPath: string | null;
  seasons?: number | null;
  title: string;
  year: number | null;
}

export interface Chapter {
  films: PersonFilm[];
  key: string;
  label: string;
  lead: PersonFilm | null;
  numeral: string;
}

export interface SocialLink {
  icon: string;
  key: string;
  label: string;
  url: string;
}

export interface LifeFacts {
  age: number | null;
  born: string | null;
  died: string | null;
  place: string | null;
}

export const SIGNATURE_COUNT = 4;

const DEPARTMENT_ROLES: Readonly<Record<string, string>> = {
  Acting: "Actor",
  Directing: "Director",
  Writing: "Writer",
  Production: "Producer",
  Editing: "Editor",
  Camera: "Cinematographer",
  Sound: "Sound",
  Art: "Art",
  "Costume & Make-Up": "Costume & Make-Up",
  "Visual Effects": "Visual Effects",
  Lighting: "Lighting",
  Crew: "Crew",
};

const PERSON_DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
});

const ROMAN: readonly [number, string][] = [
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

export function toRoman(value: number): string {
  let rest = value;
  let out = "";
  for (const [amount, mark] of ROMAN) {
    while (rest >= amount) {
      out += mark;
      rest -= amount;
    }
  }
  return out;
}

export function parsePersonId(raw: string): number | null {
  return /^[1-9]\d{0,9}$/.test(raw) ? Number(raw) : null;
}

export function departmentRole(department: string | null): string | null {
  if (!department) return null;
  return DEPARTMENT_ROLES[department] ?? department;
}

function lifeSpan(
  person: Pick<PersonDetails, "birthday" | "deathday">,
): string | null {
  const born = person.birthday?.slice(0, 4);
  const died = person.deathday?.slice(0, 4);
  if (born && died) return `${born}–${died}`;
  if (born) return `Born ${born}`;
  if (died) return `Died ${died}`;
  return null;
}

export function dockLine(
  person: Pick<PersonDetails, "knownForDepartment">,
  films: number,
): string {
  return [
    departmentRole(person.knownForDepartment),
    films ? pluralize(films, "film") : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function describePerson(
  person: PersonDetails,
  films: number | null = null,
): string {
  return [
    departmentRole(person.knownForDepartment),
    lifeSpan(person),
    films ? pluralize(films, "film") : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function parseDay(date: string | null): Date | null {
  if (!date) return null;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDate(date: string | null): string | null {
  const parsed = parseDay(date);
  return parsed ? PERSON_DATE_FORMAT.format(parsed) : null;
}

function calculateAge(
  birthday: string | null,
  deathday: string | null,
  now: Date,
): number | null {
  const birth = parseDay(birthday);
  if (!birth) return null;
  const end = parseDay(deathday) ?? now;

  let age = end.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    end.getUTCMonth() < birth.getUTCMonth() ||
    (end.getUTCMonth() === birth.getUTCMonth() &&
      end.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 ? age : null;
}

export function getLifeFacts(
  person: Pick<PersonDetails, "birthday" | "deathday" | "placeOfBirth">,
  now: Date = new Date(),
): LifeFacts {
  return {
    age: calculateAge(person.birthday, person.deathday, now),
    born: formatDate(person.birthday),
    died: formatDate(person.deathday),
    place: person.placeOfBirth,
  };
}
