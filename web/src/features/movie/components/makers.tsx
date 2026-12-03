import "server-only";
import type { JSX } from "react";
import { Carousel, cn, DockLink, Image } from "@/ui";
import {
  DETAIL,
  FILL,
  RADIUS,
  STUDIO,
  TILE_GRID,
  tileGridItem,
  TONE,
} from "@/ui/tokens";
import { Heading } from "@/features/detail-page/components/layout";
import { DetailPart, DetailSection } from "@/features/detail-page/motion";
import {
  type LogoInk,
  type MovieDetails,
  tmdbImageUrl,
} from "@/infrastructure/tmdb/model";
import { getCollection, getLogoInk } from "@/infrastructure/tmdb/server";
import { companyHref } from "@/shared/site";
import { MoviePosterLink } from "./stage";

const COMPANY_LIMIT = 8;

export async function MovieCompanies({
  companies,
}: {
  companies: MovieDetails["productionCompanies"];
}): Promise<JSX.Element | null> {
  const shown = companies.slice(0, COMPANY_LIMIT);
  if (shown.length === 0) return null;
  const inks = await Promise.all(
    shown.map((company) => getLogoInk(company.logoPath)),
  );

  return (
    <DetailSection className="flex w-full flex-col" cue="tiles">
      <Heading title="Companies" />
      <ul className={TILE_GRID}>
        {shown.map((company, index) => {
          const logo = tmdbImageUrl("logo", company.logoPath, "w300");
          return (
            <DetailPart
              as="li"
              className={tileGridItem(index, shown.length)}
              index={index}
              key={company.id}
              name="tile"
            >
              <DockLink
                className={cn(
                  FILL,
                  "ui-fade flex h-28 flex-col items-center justify-center rounded-card px-4 text-center",
                )}
                href={companyHref(company.id)}
              >
                {logo ? (
                  <CompanyLogo
                    alt={company.name}
                    ink={inks[index] ?? "own"}
                    src={logo}
                  />
                ) : (
                  <span className="line-clamp-2 type-meta font-medium text-ink">
                    {company.name}
                  </span>
                )}
              </DockLink>
            </DetailPart>
          );
        })}
      </ul>
    </DetailSection>
  );
}

export async function MovieCollection({
  collection,
  movieId,
}: {
  collection: MovieDetails["collection"];
  movieId: number;
}): Promise<JSX.Element | null> {
  if (!collection) return null;
  const result = await getCollection(collection.id);
  if (!result.success || result.data.parts.length < 2) return null;
  const { backdropPath, name, parts } = result.data;
  const at = parts.findIndex((part) => part.id === movieId);
  const years = parts
    .map((part) => part.releaseYear)
    .filter((year): year is number => Boolean(year));
  const span =
    years.length > 0
      ? years[0] === years.at(-1)
        ? String(years[0])
        : `${years[0]} – ${years.at(-1)}`
      : null;
  const still = tmdbImageUrl("backdrop", backdropPath, "w1280");

  return (
    <DetailSection className="flex w-full flex-col" cue="row">
      <Heading title={name} />
      <DetailPart
        className="relative isolate overflow-hidden rounded-panel bg-plate"
        name="tile"
      >
        {still ? (
          <>
            <Image
              alt=""
              className="object-cover"
              sizes="(min-width: 1024px) 1024px, 100vw"
              src={still}
              wrapperClassName="absolute inset-0 -z-10"
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-linear-to-t from-page/90 via-page/70 to-page/40 md:bg-linear-to-r"
            />
          </>
        ) : null}
        <div className="flex flex-col gap-6 p-5 sm:p-6 md:flex-row md:items-center md:gap-10 md:p-8">
          <div className="flex shrink-0 flex-col gap-1">
            <span className={`${TONE.label} text-ink-body`}>
              {at === -1 ? "The series" : "This film is"}
            </span>
            <span className="font-zuume type-display-sm leading-none font-bold text-ink uppercase">
              {at === -1
                ? `${parts.length} films`
                : `Part ${at + 1} of ${parts.length}`}
            </span>
            {span ? (
              <span className="type-meta text-ink-muted tabular-nums">
                {span}
              </span>
            ) : null}
          </div>
          <div className="-mx-5 min-w-0 flex-1 sm:-mx-6 md:mx-0">
            <Carousel
              arrowClassName={TONE.arrows}
              className="px-5 sm:px-6 md:justify-end-safe md:px-0"
              itemClassName="w-24 sm:w-28"
              label={name}
              part="slide"
            >
              {parts.map((part, index) => {
                const current = index === at;
                return (
                  <MoviePosterLink
                    key={part.id}
                    caption={
                      <span
                        className={cn(
                          "type-meta tabular-nums",
                          current ? "font-medium text-ink" : "text-ink-muted",
                        )}
                      >
                        {current ? "This film" : (part.releaseYear ?? "TBA")}
                      </span>
                    }
                    movie={{
                      id: part.id,
                      posterPath: part.posterPath,
                      title: part.title,
                      year: part.releaseYear,
                    }}
                    radius={RADIUS.card}
                    sizes="112px"
                  />
                );
              })}
            </Carousel>
          </div>
        </div>
      </DetailPart>
    </DetailSection>
  );
}

function CompanyLogo({
  alt,
  ink,
  src,
}: {
  alt: string;
  ink: LogoInk;
  src: string;
}): JSX.Element {
  return (
    <Image
      alt={alt}
      className={cn(
        STUDIO.tileLogo,
        ink === "dark" && DETAIL.logoLit,
        ink === "plate" && STUDIO.logoPlate,
      )}
      fit="contain"
      layout="intrinsic"
      src={src}
      wrapperClassName={STUDIO.tileLogoBox}
    />
  );
}
