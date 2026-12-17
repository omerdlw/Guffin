"use client";

import { type JSX, type ReactNode, useState } from "react";
import { useDockActionClass } from "@omerdlw/base-framework/dock";
import { usePage } from "@omerdlw/base-framework/kernel";
import { useDeparture } from "@omerdlw/base-framework/navigation";
import {
  cn,
  DEAL_ITEM,
  DETAIL,
  FILM_CONTAINER_CLASS,
  PAGE_CLASS,
  pageBodyClass,
  personNameClass,
  RADIUS,
  STUDIO,
  TONE,
  VIEW_CLASS,
} from "@/design/tokens";
import { COMPANY_HERO } from "@/screen/company/classes";
import { SeenMark, SeenProvider, useSeen } from "@/social/diary/hooks";
import { SeriesPosterLink } from "@/screen/series/poster";
import { type CompanyDetails, type LogoInk, tmdbImageUrl } from "@/lib/tmdb";
import { formatCompact, pluralize } from "@/lib/format";
import { useTask } from "@/lib/hooks";
import { getCompanyFilmsAction } from "./actions";
import {
  COMPANY_DEFAULT_SORT,
  COMPANY_ICON,
  COMPANY_SORTS,
  type CompanyFilm,
  type CompanyPage,
  type CompanyScope,
  type CompanyShelf,
  type CompanyShelves,
  type CompanySort,
  SCOPE_NOUNS,
} from "./model";
import {
  CompanyHeader,
  CompanyPart,
  CompanySection,
  CompanyStage,
} from "./theme";
import { ActionIcon, ActionLabel } from "@/design/dock/action";
import { Button } from "@/design/primitives/button";
import { Carousel } from "@/design/primitives/carousel";
import { DockAction } from "@/design/dock/surface";
import { DockClear } from "@/design/dock/control";
import { Image } from "@/design/primitives/image";
import { Segmented } from "@/design/primitives/segmented";
import { Backdrop } from "@/design/primitives/backdrop";
import { MoviePosterLink } from "@/design/primitives/media-card";

const keyOf = (film: CompanyFilm) => `${film.kind ?? "movie"}-${film.id}`;

const unique = (films: readonly CompanyFilm[]) => {
  const seen = new Set<string>();
  return films.filter(
    (film) => !seen.has(keyOf(film)) && seen.add(keyOf(film)),
  );
};

const isFilm = (film: CompanyFilm) => film.kind !== "series";

function describeCompany(
  company: Pick<CompanyDetails, "headquarters" | "originCountry">,
  counts: { films: number; series: number },
): string {
  return [
    counts.films > 0 ? pluralize(counts.films, "film") : null,
    counts.series > 0 ? pluralize(counts.series, "series", "series") : null,
    company.headquarters ?? company.originCountry,
  ]
    .filter(Boolean)
    .join(" · ");
}

function Stat({
  index,
  label,
  value,
}: {
  index: number;
  label: string;
  value: ReactNode;
}) {
  return (
    <CompanyPart
      as="li"
      className={COMPANY_HERO.stat}
      index={index}
      name="stat"
    >
      <span className={COMPANY_HERO.statValue}>{value}</span>
      <span className={COMPANY_HERO.statLabel}>{label}</span>
    </CompanyPart>
  );
}

function SeenStat({ index }: { index: number }) {
  const { known, watched } = useSeen();
  if (!known || watched.size === 0) return null;
  return (
    <Stat
      index={index}
      label="Seen"
      value={
        <>
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-watched"
          />
          {watched.size}
        </>
      }
    />
  );
}

function CompanyHero({
  company,
  films,
  ink,
  since,
  series,
}: {
  company: CompanyDetails;
  films: number;
  ink: LogoInk;
  series: number;
  since: number | null;
}) {
  const logo = tmdbImageUrl("logo", company.logoPath, "w500");
  const crisp = tmdbImageUrl("logo", company.logoPath, "original");
  const place = company.headquarters ?? company.originCountry;

  return (
    <header className={COMPANY_HERO.head}>
      {logo ? (
        <CompanyPart name="logo">
          <Image
            alt={company.name}
            className={cn(
              COMPANY_HERO.logo,
              ink === "dark" && DETAIL.logoLit,
              ink === "plate" && STUDIO.logoPlate,
            )}
            fit="contain"
            layout="intrinsic"
            priority
            src={logo}
            srcSet={crisp ? `${logo} 1x, ${crisp} 2x` : undefined}
            wrapperClassName={COMPANY_HERO.logoBox}
          />
        </CompanyPart>
      ) : null}

      <CompanyPart
        as="h1"
        className={
          logo
            ? COMPANY_HERO.name
            : cn(personNameClass(company.name), "text-center text-content")
        }
        name="name"
      >
        {company.name}
      </CompanyPart>

      {place || company.parent ? (
        <CompanyPart as="ul" className={COMPANY_HERO.facts} name="facts">
          {place ? <li className={COMPANY_HERO.fact}>{place}</li> : null}
          {company.parent ? (
            <li className={COMPANY_HERO.fact}>
              <span>
                Part of{" "}
                <span className={COMPANY_HERO.parent}>
                  {company.parent.name}
                </span>
              </span>
            </li>
          ) : null}
        </CompanyPart>
      ) : null}

      <ul aria-label="Catalogue" className={COMPANY_HERO.stats}>
        {films > 0 ? (
          <Stat
            index={0}
            label={films === 1 ? "Film" : "Films"}
            value={formatCompact(films)}
          />
        ) : null}
        {series > 0 ? (
          <Stat index={1} label="Series" value={formatCompact(series)} />
        ) : null}
        {since !== null ? (
          <Stat index={2} label="Since" value={String(since)} />
        ) : null}
        <SeenStat index={3} />
      </ul>
    </header>
  );
}

function CompanyHeading({
  aside,
  title,
}: {
  aside?: ReactNode;
  title: string;
}) {
  return (
    <CompanyHeader
      actions={aside}
      nameClassName={`min-w-0 ${TONE.label} text-content-secondary`}
      part="header"
      title={title}
    />
  );
}

function FilmPoster({
  film,
  radius,
  sizes,
}: {
  film: CompanyFilm;
  radius: number;
  sizes: string;
}) {
  if (film.kind === "series") {
    return (
      <SeriesPosterLink
        radius={radius}
        seasons={film.seasons}
        series={{
          id: film.id,
          posterPath: film.posterPath,
          title: film.title,
          year: film.releaseYear,
        }}
        sizes={sizes}
      />
    );
  }
  return (
    <MoviePosterLink
      movie={{
        id: film.id,
        posterPath: film.posterPath,
        title: film.title,
        year: film.releaseYear,
      }}
      overlay={<SeenMark id={film.id} />}
      radius={radius}
      sizes={sizes}
    />
  );
}

function ShelfRow({ shelf }: { shelf: CompanyShelf }) {
  const { known, watched } = useSeen();
  const seen = known
    ? shelf.films.reduce(
        (n, film) => n + Number(isFilm(film) && watched.has(film.id)),
        0,
      )
    : 0;

  return (
    <CompanySection className="flex w-full flex-col" cue="shelf">
      <CompanyHeading
        aside={
          seen > 0 ? (
            <span className={cn(TONE.label, "text-watched")}>{seen} seen</span>
          ) : undefined
        }
        title={shelf.title}
      />
      <Carousel
        arrowClassName={TONE.arrows}
        deal="poster"
        itemClassName={DEAL_ITEM}
        label={shelf.title}
        part="slide"
      >
        {shelf.films.map((film) => (
          <FilmPoster
            film={film}
            key={keyOf(film)}
            radius={RADIUS.card}
            sizes="(min-width: 768px) 22vw, 30vw"
          />
        ))}
      </Carousel>
    </CompanySection>
  );
}

function FilmGrid({ films }: { films: readonly CompanyFilm[] }) {
  return (
    <ul className={COMPANY_HERO.grid}>
      {films.map((film, index) => (
        <CompanyPart as="li" index={index} key={keyOf(film)} name="film">
          <FilmPoster
            film={film}
            radius={RADIUS.tile}
            sizes="(min-width: 1024px) 160px, (min-width: 640px) 22vw, 30vw"
          />
        </CompanyPart>
      ))}
    </ul>
  );
}

type Catalogue = ReturnType<typeof useCatalogue>;

function useCatalogue(
  company: number,
  initial: CompanyPage,
  first: CompanyScope,
) {
  const [sort, setSort] = useState<CompanySort>(COMPANY_DEFAULT_SORT);
  const [scope, setScope] = useState<CompanyScope>(first);
  const [shelf, setShelf] = useState(initial);
  const films = unique(shelf.films);
  const {
    busy,
    pending: loading,
    run,
  } = useTask({
    fallback: "Couldn't load these movies. Please try again",
    name: "Company films",
  });

  const load = async (
    page: number,
    nextSort: CompanySort,
    nextScope: CompanyScope,
  ) => {
    const more = page > 1;
    const result = await run(
      () => getCompanyFilmsAction(company, page, nextSort, nextScope),
      { key: more ? "more" : "sort" },
    );
    if (!result) return;
    setShelf((current) =>
      more
        ? {
            ...result.films,
            films: [...current.films, ...result.films.films],
          }
        : result.films,
    );
  };

  const [inView, setInView] = useState(false);
  const watch = (node: HTMLElement | null) => {
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) =>
      setInView(Boolean(entry?.isIntersecting)),
    );
    observer.observe(node);
    return () => observer.disconnect();
  };

  const hasMore = shelf.page < shelf.totalPages;
  const loadMore = () => {
    if (loading || !hasMore) return;
    void load(shelf.page + 1, sort, scope);
  };

  const chooseSort = (next: CompanySort) => {
    if (loading || next === sort) return;
    setSort(next);
    void load(1, next, scope);
  };

  const chooseScope = (next: CompanyScope) => {
    if (loading || next === scope) return;
    setScope(next);
    void load(1, sort, next);
  };

  return {
    chooseScope,
    chooseSort,
    films,
    hasMore,
    inView,
    loading,
    loadingMore: busy("more"),
    loadMore,
    scope,
    sort,
    watch,
  };
}

function MoreFilmsAction({
  loading,
  noun,
  onClick,
}: {
  loading: boolean;
  noun: string;
  onClick: () => void;
}): JSX.Element {
  const actionClass = useDockActionClass();
  return (
    <DockAction>
      <Button
        className={actionClass({ className: "w-full" })}
        loading={loading}
        onClick={onClick}
        type="button"
      >
        <ActionIcon icon="solar:add-circle-bold" />
        <ActionLabel>{`More ${noun}`}</ActionLabel>
      </Button>
    </DockAction>
  );
}

const SCOPE_LABELS: Record<CompanyScope, string> = {
  films: "Films",
  network: "Series",
  series: "Series",
};

function CatalogueSection({
  catalogue,
  scopes,
}: {
  catalogue: Catalogue;
  scopes: readonly CompanyScope[];
}) {
  const { chooseScope, chooseSort, films, loading, scope, sort, watch } =
    catalogue;
  const noun = SCOPE_NOUNS[scope];
  return (
    <CompanySection className="flex w-full flex-col" cue="catalogue">
      <CompanyHeading
        aside={
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
            {scopes.length > 1 ? (
              <Segmented
                ariaLabel="Kind of titles"
                items={scopes.map((key) => ({
                  disabled: loading,
                  key,
                  label: SCOPE_LABELS[key],
                }))}
                onChange={chooseScope}
                value={scope}
              />
            ) : null}
            <Segmented
              ariaLabel={`Order of ${noun.many.toLowerCase()}`}
              kind="value"
              items={COMPANY_SORTS.map((option) => ({
                disabled: loading,
                key: option.key,
                label: option.label,
              }))}
              onChange={chooseSort}
              value={sort}
            />
          </div>
        }
        title={noun.title}
      />
      <div ref={watch}>
        {films.length > 0 ? (
          <FilmGrid films={films} />
        ) : (
          <p className="py-14 text-center text-body text-content-tertiary">
            No {noun.many.toLowerCase()} from this{" "}
            {scope === "network" ? "network" : "company"} yet.
          </p>
        )}
      </div>
    </CompanySection>
  );
}

export function CompanyView({
  company,
  ink,
  kind = "company",
  opening,
}: {
  company: CompanyDetails;
  ink: LogoInk;
  kind?: "company" | "network";
  opening: CompanyShelves;
}): JSX.Element {
  const departure = useDeparture()?.href;
  const {
    backdrop,
    catalogue: initial,
    scopes,
    seriesTotal,
    shelves,
    since,
  } = opening;
  const first = scopes[0] ?? "films";
  const filmTotal = first === "films" ? initial.totalResults : 0;
  const catalogue = useCatalogue(company.id, initial, first);
  const { films, hasMore, inView, loadingMore, loadMore, scope } = catalogue;
  const ids = [
    ...new Set(
      [...shelves.flatMap((row) => row.films), ...films]
        .filter(isFilm)
        .map((film) => film.id),
    ),
  ];
  const noun = SCOPE_NOUNS[scope].many.toLowerCase();
  const action =
    hasMore && inView ? (
      <MoreFilmsAction loading={loadingMore} noun={noun} onClick={loadMore} />
    ) : undefined;
  const still = tmdbImageUrl("backdrop", backdrop, "original");

  usePage({
    title: company.name,
    dock: {
      action,
      description:
        describeCompany(company, { films: filmTotal, series: seriesTotal }) ||
        (kind === "network" ? "Network" : "Production company"),
      icon: tmdbImageUrl("logo", company.logoPath, "w92") ?? COMPANY_ICON,
      name: `${kind}-${company.id}`,
      targetPath: departure,
    },
  });

  return (
    <CompanyStage>
      <SeenProvider ids={ids}>
        <main
          className={`ui-scene overflow-x-clip ${PAGE_CLASS}`}
          data-cinematic=""
          id="main"
        >
          <DockClear extra="2rem" />
          <div className={FILM_CONTAINER_CLASS}>
            {still ? <Backdrop size="tall" src={still} /> : null}
            <div className={pageBodyClass(Boolean(still), true)}>
              <CompanyHero
                company={company}
                films={filmTotal}
                ink={ink}
                series={seriesTotal}
                since={since}
              />
              {company.description ? (
                <CompanyPart as="p" className={COMPANY_HERO.intro} name="intro">
                  {company.description}
                </CompanyPart>
              ) : null}
              <div className={VIEW_CLASS}>
                {shelves.map((shelf) => (
                  <ShelfRow key={shelf.key} shelf={shelf} />
                ))}
                <CatalogueSection catalogue={catalogue} scopes={scopes} />
              </div>
            </div>
          </div>
        </main>
      </SeenProvider>
    </CompanyStage>
  );
}
