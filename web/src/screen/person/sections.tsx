"use client";

import { ImageModal, type ImageModalData } from "@/screen/detail/image.modal";
import type { ReactNode } from "react";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { useModal } from "@omerdlw/base-framework/modal";
import {
  Carousel,
  cn,
  MediaCard,
  TextButton,
  useSurfacePreload,
  Backdrop,
} from "@/design";
import { DEAL_ITEM, PERSON_HERO, RADIUS, TONE } from "@/design/tokens";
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
import { personBioSurface } from "@/screen/surfaces";
import { useBackdropPath } from "@/screen/detail/artwork";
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

export function PersonSignature({
  films,
  title,
}: {
  films: readonly PersonFilm[];
  title: string;
}) {
  return (
    <PersonSection className="flex w-full flex-col" cue="signature">
      <PersonHeading title={title} />
      <ol className={PERSON_HERO.roles}>
        {films.map((film, index) => (
          <PersonPart
            as="li"
            className={cn("min-w-0", index % 2 === 1 && PERSON_HERO.roleDrop)}
            index={index}
            key={film.key}
            name="role"
          >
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
              sizes="(min-width: 1024px) 260px, 45vw"
            />
          </PersonPart>
        ))}
      </ol>
    </PersonSection>
  );
}

const MAX_ALIASES = 4;

export function PersonBiography({
  aliases,
  excerpt,
  full,
  name,
  truncated,
}: {
  aliases: readonly string[];
  excerpt: string;
  full: string;
  name: string;
  truncated: boolean;
}) {
  const { openSurface } = useDockActions();
  useSurfacePreload(personBioSurface);
  const shown = aliases.slice(0, MAX_ALIASES);

  const openFull = () => {
    void personBioSurface.open(openSurface, {
      data: { biography: full, name },
    });
  };

  return (
    <PersonSection className="flex w-full flex-col" cue="biography">
      <PersonHeading
        aside={
          truncated ? (
            <PersonPart name="more">
              <TextButton
                aria-label={`Read the full biography of ${name}`}
                onClick={openFull}
                variant="label"
              >
                Read more
              </TextButton>
            </PersonPart>
          ) : null
        }
        title="Biography"
      />
      <div className="flex w-full flex-col gap-8">
        <PersonPart as="p" className={PERSON_HERO.bio} name="prose">
          {excerpt}
        </PersonPart>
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
      <Carousel
        arrowClassName={TONE.arrows}
        deal="poster"
        itemClassName={DEAL_ITEM}
        label={title}
        part="slide"
      >
        {films.map((film) => (
          <ChapterTile film={film} key={film.key} />
        ))}
      </Carousel>
    </PersonSection>
  );
}

export function PersonChapters({ chapters }: { chapters: readonly Chapter[] }) {
  return (
    <>
      {chapters.map((chapter) => (
        <ChapterRow chapter={chapter} key={chapter.key} />
      ))}
    </>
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
