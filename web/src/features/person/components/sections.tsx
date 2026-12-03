"use client";

import type { ReactNode } from "react";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { useModal } from "@omerdlw/base-framework/modal";
import { Carousel, cn, MediaCard, TextButton, useSurfacePreload } from "@/ui";
import { DEAL_ITEM, PERSON_HERO, RADIUS, TONE } from "@/ui/tokens";
import { SeenMark, useSeen } from "@/features/account/components/seen";
import { useArtworkPath } from "@/features/artwork/components/artwork";
import { artworkAttributes } from "@/features/artwork/store";
import { ImageModal } from "@/features/detail-page/components/image-modal";
import { DetailBackdrop } from "@/features/detail-page/components/stage";
import type { ImageModalData } from "@/features/detail-page/model";
import { MoviePosterLink } from "@/features/movie/components/stage";
import {
  type PersonDetails,
  type PersonImage,
  tmdbImageUrl,
} from "@/infrastructure/tmdb/model";
import { pluralize } from "@/shared/format";
import type { Chapter, PersonFilm } from "../model";
import { PersonHeader, PersonPart, PersonSection } from "../motion";
import { personBioSurface } from "../surfaces";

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
      nameClassName={`min-w-0 ${TONE.label} text-ink-body`}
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
  const path = useArtworkPath("person", person.id, "backdrop", fallback);
  const image = tmdbImageUrl("backdrop", path, "original");
  if (!image) return null;

  return <DetailBackdrop src={image} tall />;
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
            <MoviePosterLink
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
      <div className="flex w-full flex-col gap-fib-5">
        <PersonPart as="p" className={PERSON_HERO.bio} name="prose">
          {excerpt}
        </PersonPart>
        {shown.length > 0 ? (
          <PersonPart
            as="p"
            className="type-body text-pretty text-ink-muted"
            name="alias"
          >
            <span className={cn(TONE.label, "mr-3 text-ink-faint")}>
              Also known as
            </span>
            {shown.join(" · ")}
          </PersonPart>
        ) : null}
      </div>
    </PersonSection>
  );
}

function ChapterTile({ film }: { film: Chapter["films"][number] }) {
  return (
    <MoviePosterLink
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
          <span className={cn(TONE.label, "text-ink-muted")}>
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
        part="slide"
      >
        {portraits.map((portrait, index) => {
          const full = tmdbImageUrl("profile", portrait.filePath, "original");
          return (
            <MediaCard
              key={portrait.filePath}
              {...artworkAttributes("poster", portrait.filePath)}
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
