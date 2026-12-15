"use client";

import { ImageModal, type ImageModalData } from "@/screen/detail/image.modal";
import type { CSSProperties, ReactNode } from "react";
import { useModal } from "@omerdlw/base-framework/modal";
import {
  cn,
  DEAL_ITEM,
  DETAIL,
  PERSON_HERO,
  RADIUS,
  TONE,
} from "@/design/tokens";
import { PosterScrim } from "@/design/primitives/poster-scrim";
import { SeenMark, useSeen } from "@/social/diary/hooks";
import {
  type PersonDetails,
  type PersonImage,
  tmdbImageSrcSet,
  tmdbImageUrl,
} from "@/lib/tmdb";
import { pluralize } from "@/lib/format";
import { movieHref } from "@/lib/site";
import { SeriesPosterLink } from "@/screen/series/poster";
import type { Chapter, PersonFilm, PersonSeries } from "./model";
import { PersonHeader, PersonPart, PersonSection } from "./theme";
import { Read } from "@/motion/effects/read";
import { useBackdropPath } from "@/screen/detail/artwork";
import { Image } from "@/design/primitives/image";
import { Carousel } from "@/design/primitives/carousel";
import { MediaCard } from "@/design/primitives/media-card";
import { Backdrop } from "@/design/primitives/backdrop";
export function PersonHeading({
  aside,
  title,
}: {
  aside?: ReactNode;
  title: string;
}) {
  return (
    <PersonHeader
      actions={aside}
      nameClassName={`min-w-0 ${TONE.label} text-content-secondary`}
      part="header"
      title={title}
    />
  );
}

export function PersonBackdrop({
  fallback,
  person,
}: {
  fallback: string | null;
  person: Pick<PersonDetails, "id">;
}) {
  const path = useBackdropPath("person", person.id, fallback);
  const image = tmdbImageUrl("backdrop", path, "original");
  if (!image) return null;

  return <Backdrop premiere size="tall" src={image} />;
}

/**
 * The films a person is best known for: four posters, each with its title and
 * the part they played, set in a zigzag that eases in as the page is read. No
 * heading: the posters say it. A director's films carry no part to name.
 */
export function PersonSignature({ films }: { films: readonly PersonFilm[] }) {
  const life = [...films].sort(
    (a, b) => (a.year ?? Infinity) - (b.year ?? Infinity),
  );

  return (
    <PersonSection
      className="flex w-full flex-col pt-10 lg:pt-16"
      cue="signature"
    >
      <ul className={PERSON_HERO.roles}>
        {life.map((film, index) => (
          <li
            className={cn(
              "min-w-0 list-none",
              index % 2 === 1 && PERSON_HERO.roleDrop,
            )}
            key={film.key}
            style={{ "--i": index } as CSSProperties}
          >
            <PersonPart name="role">
              <FilmPosterLink
                detail={film.detail}
                movie={{
                  id: film.id,
                  posterPath: film.posterPath,
                  title: film.title,
                  year: film.year,
                }}
                overlay={
                  <>
                    <SeenMark id={film.id} />
                    {film.detail ? (
                      <PosterScrim className="flex min-w-0 flex-col gap-0.5 p-4 pt-20">
                        <span className="truncate text-body font-semibold text-(--scrim-ink)">
                          {film.title}
                        </span>
                        <span className="truncate font-serif text-callout text-(--scrim-soft) italic">
                          {film.detail}
                        </span>
                      </PosterScrim>
                    ) : null}
                  </>
                }
                radius={RADIUS.card}
                sizes="(min-width: 1024px) 24vw, 46vw"
              />
            </PersonPart>
          </li>
        ))}
      </ul>
    </PersonSection>
  );
}

const pad = (number: number) => String(number).padStart(2, "0");

const MAX_ALIASES = 4;

/** The whole biography, a paragraph at a time, each lit as it is read. */
export function PersonBiography({
  aliases,
  biography,
}: {
  aliases: readonly string[];
  biography: string;
}) {
  const shown = aliases.slice(0, MAX_ALIASES);
  const paragraphs = biography
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return (
    <PersonSection className="flex w-full flex-col" cue="biography">
      <PersonHeading title="Biography" />
      <div className="flex w-full flex-col gap-8">
        <div className="flex w-full flex-col gap-6">
          {paragraphs.map((paragraph, index) => (
            <PersonPart
              as="p"
              className={PERSON_HERO.bio}
              key={index}
              name="prose"
            >
              <Read flow text={paragraph} />
            </PersonPart>
          ))}
        </div>
        {shown.length > 0 ? (
          <PersonPart
            as="p"
            className="text-body text-pretty text-content-tertiary"
            name="alias"
          >
            <span className={cn(TONE.label, "mr-3 text-content-tertiary")}>
              Also known as
            </span>
            {shown.join(" · ")}
          </PersonPart>
        ) : null}
      </div>
    </PersonSection>
  );
}

const POSTER_LINK_WIDTHS = ["w185", "w342"] as const;

function FilmPosterLink({
  detail = null,
  movie,
  overlay,
  radius,
  sizes,
}: {
  detail?: string | null;
  movie: {
    id: number;
    posterPath: string | null;
    title: string;
    year: number | null;
  };
  overlay?: ReactNode;
  radius?: number;
  sizes: string;
}) {
  const posterPath = movie.posterPath;
  const title = movie.year ? `${movie.title} (${movie.year})` : movie.title;
  const label = detail ? `${title}, ${detail}` : title;

  return (
    <MediaCard
      fallbackIcon="solar:clapperboard-play-bold"
      href={movieHref(movie.id)}
      image={{
        crossOrigin: "anonymous",
        sizes,
        src: tmdbImageUrl("poster", posterPath, "w342"),
        srcSet:
          tmdbImageSrcSet("poster", posterPath, POSTER_LINK_WIDTHS) ??
          undefined,
      }}
      label={label}
      overlay={overlay}
      radius={radius}
      tooltip={label}
    />
  );
}

function ChapterTile({ film }: { film: Chapter["films"][number] }) {
  return (
    <FilmPosterLink
      detail={film.detail}
      movie={{
        id: film.id,
        posterPath: film.posterPath,
        title: film.title,
        year: film.year,
      }}
      overlay={<SeenMark id={film.id} />}
      radius={RADIUS.card}
      sizes="(min-width: 768px) 22vw, 30vw"
    />
  );
}

function ChapterRow({ chapter }: { chapter: Chapter }) {
  const { known, watched } = useSeen();
  const { films, label } = chapter;
  const seen = known
    ? films.reduce((n, film) => n + Number(watched.has(film.id)), 0)
    : 0;
  const title = chapter.key === "next" ? "Still to come" : `The ${label}`;

  return (
    <PersonSection className="flex w-full flex-col" cue="chapter">
      <PersonHeading
        aside={
          <span className={cn(TONE.label, "text-content-tertiary")}>
            {pluralize(films.length, "film")}
            {seen > 0 ? (
              <span className="text-watched"> · {seen} seen</span>
            ) : null}
          </span>
        }
        title={title}
      />
      <ul className="grid w-full grid-cols-3 gap-x-4 gap-y-8 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
        {films.map((film, index) => (
          <PersonPart
            as="li"
            className="min-w-0 list-none"
            index={index}
            key={film.key}
            name="tile"
          >
            <ChapterTile film={film} />
          </PersonPart>
        ))}
      </ul>
    </PersonSection>
  );
}

/** An actor's films: a poster grid, one decade at a time. */
export function PersonChapters({ chapters }: { chapters: readonly Chapter[] }) {
  return (
    <>
      {chapters.map((chapter) => (
        <ChapterRow chapter={chapter} key={chapter.key} />
      ))}
    </>
  );
}

export type FilmLogos = Readonly<
  Record<number, { aspect: number; mono: boolean; path: string }>
>;

function FilmFrame({
  film,
  logo,
  number,
}: {
  film: PersonFilm;
  logo: FilmLogos[number] | undefined;
  number: number;
}) {
  const still = film.backdropPath ?? null;
  const label = film.year ? `${film.title} (${film.year})` : film.title;
  const mark = logo ? tmdbImageUrl("logo", logo.path, "w300") : null;

  return (
    <MediaCard
      aspect="video"
      fallbackIcon="solar:clapperboard-play-bold"
      href={movieHref(film.id)}
      image={
        still
          ? {
              crossOrigin: "anonymous",
              sizes: "(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw",
              src: tmdbImageUrl("backdrop", still, "w780"),
            }
          : {
              crossOrigin: "anonymous",
              sizes: "(min-width: 640px) 45vw, 100vw",
              src: tmdbImageUrl("poster", film.posterPath, "w342"),
            }
      }
      label={label}
      overlay={
        <>
          <span
            className={cn(
              TONE.label,
              "pointer-events-none absolute top-3 left-3 z-10 rounded-full bg-surface/55 px-2.5 py-1 text-content tabular-nums",
            )}
          >
            {pad(number)}
          </span>
          <SeenMark id={film.id} />
          <PosterScrim className="flex min-w-0 items-end justify-between gap-4 p-4 pt-24">
            {mark && logo ? (
              <Image
                alt={film.title}
                className={cn(
                  "h-auto max-h-11 w-auto object-bottom-left",
                  logo.mono && DETAIL.logoLit,
                )}
                fit="contain"
                height={Math.round(300 / logo.aspect)}
                layout="intrinsic"
                src={mark}
                width={300}
                wrapperClassName="max-w-[62%]"
              />
            ) : (
              <h3 className="min-w-0 truncate font-zuume text-figure text-(--scrim-ink) uppercase">
                {film.title}
              </h3>
            )}
            {film.year ? (
              <span className="shrink-0 text-footnote font-medium text-(--scrim-soft) tabular-nums">
                {film.year}
              </span>
            ) : null}
          </PosterScrim>
        </>
      }
      radius={RADIUS.card}
      tooltip={label}
    />
  );
}

/**
 * A director's whole body of work, in the order it was made: every film a
 * wide frame of its own, numbered, with its title mark and year at the foot,
 * so the career reads as a run of pictures rather than a shelf of posters.
 */
export function PersonFilmography({
  films,
  logos = {},
}: {
  films: readonly PersonFilm[];
  logos?: FilmLogos;
}) {
  const { known, watched } = useSeen();
  const seen = known
    ? films.reduce((n, film) => n + Number(watched.has(film.id)), 0)
    : 0;

  return (
    <PersonSection className="flex w-full flex-col" cue="chapter">
      <PersonHeading
        aside={
          <span className={cn(TONE.label, "text-content-tertiary")}>
            {pluralize(films.length, "film")}
            {seen > 0 ? (
              <span className="text-watched"> · {seen} seen</span>
            ) : null}
          </span>
        }
        title="Filmography"
      />
      <ol className="grid w-full grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {films.map((film, index) => (
          <PersonPart
            as="li"
            className="min-w-0 list-none"
            index={index}
            key={film.key}
            name="tile"
          >
            <FilmFrame film={film} logo={logos[film.id]} number={index + 1} />
          </PersonPart>
        ))}
      </ol>
    </PersonSection>
  );
}

export function PersonSeriesRow({
  seasons = {},
  series,
}: {
  seasons?: Readonly<Record<number, number>>;
  series: readonly PersonSeries[];
}) {
  return (
    <PersonSection className="flex w-full flex-col" cue="chapter">
      <PersonHeading
        aside={
          <span className={cn(TONE.label, "text-content-tertiary")}>
            {pluralize(series.length, "series", "series")}
          </span>
        }
        title="Series"
      />
      <Carousel
        arrowClassName={TONE.arrows}
        deal="poster"
        itemClassName={DEAL_ITEM}
        label="Series"
        part="slide"
      >
        {series.map((show) => (
          <SeriesPosterLink
            detail={show.detail}
            key={show.id}
            radius={RADIUS.card}
            seasons={seasons[show.id] ?? null}
            series={show}
            sizes="(min-width: 768px) 22vw, 30vw"
          />
        ))}
      </Carousel>
    </PersonSection>
  );
}

export function PersonSheet({
  name,
  portraits,
}: {
  name: string;
  portraits: readonly PersonImage[];
}) {
  const [openImage] = useModal(ImageModal);

  return (
    <PersonSection className="flex w-full flex-col" cue="sheet">
      <PersonHeading title="Portraits" />
      <Carousel
        arrowClassName={TONE.arrows}
        deal="poster"
        itemClassName={DEAL_ITEM}
        label={`Portraits of ${name}`}
        part="print"
      >
        {portraits.map((portrait, index) => {
          const full = tmdbImageUrl("profile", portrait.filePath, "original");
          return (
            <MediaCard
              key={portrait.filePath}
              aspect="poster"
              image={{
                sizes: "(min-width: 768px) 22vw, 30vw",
                src: tmdbImageUrl("profile", portrait.filePath, "h632"),
              }}
              label={`View portrait ${index + 1} of ${name}`}
              onClick={() => {
                if (!full) return;
                const data: ImageModalData = {
                  alt: `Portrait ${index + 1} of ${name}`,
                  src: full,
                };
                void openImage(data);
              }}
              radius={RADIUS.card}
            />
          );
        })}
      </Carousel>
    </PersonSection>
  );
}
