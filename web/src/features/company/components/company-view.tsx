"use client";

import {
  type JSX,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
} from "react";
import { useDockActionClass } from "@omerdlw/base-framework/dock";
import { usePage } from "@omerdlw/base-framework/kernel";
import { useDeparture } from "@omerdlw/base-framework/navigation";
import {
  ActionIcon,
  ActionLabel,
  Button,
  Carousel,
  cn,
  DockAction,
  DockClear,
  Image,
  SegmentedControl,
} from "@/ui";
import {
  COMPANY_HERO,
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
} from "@/ui/tokens";
import {
  SeenMark,
  SeenProvider,
  useSeen,
} from "@/features/account/components/seen";
import { DetailBackdrop } from "@/features/detail-page/components/stage";
import { MoviePosterLink } from "@/features/movie/components/stage";
import {
  type CompanyDetails,
  type LogoInk,
  tmdbImageUrl,
} from "@/infrastructure/tmdb/model";
import { formatCompact, pluralize } from "@/shared/format";
import { useTask } from "@/shared/task";
import { getCompanyFilmsAction } from "../actions";
import {
  COMPANY_DEFAULT_SORT,
  COMPANY_ICON,
  COMPANY_SORTS,
  type CompanyFilm,
  type CompanyPage,
  type CompanyShelf,
  type CompanyShelves,
  type CompanySort,
} from "../model";
import {
  CompanyHeader,
  CompanyPart,
  CompanySection,
  CompanyStage,
} from "../motion";

const unique = (films: readonly CompanyFilm[]) => {
  const seen = new Set<number>();
  return films.filter((film) => !seen.has(film.id) && seen.add(film.id));
};

function describeCompany(
  company: Pick<CompanyDetails, "headquarters" | "originCountry">,
  films: number,
): string {
  return [
    films > 0 ? pluralize(films, "film") : null,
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
}: {
  company: CompanyDetails;
  films: number;
  ink: LogoInk;
  since: number | null;
}) {
  const logo = tmdbImageUrl("logo", company.logoPath, "original");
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
            wrapperClassName={COMPANY_HERO.logoBox}
          />
        </CompanyPart>
      ) : null}

      <CompanyPart
        as="h1"
        className={
          logo
            ? COMPANY_HERO.name
            : cn(personNameClass(company.name), "text-center text-ink")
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
        {since !== null ? (
          <Stat index={1} label="Since" value={String(since)} />
        ) : null}
        <SeenStat index={2} />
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
      nameClassName={`min-w-0 ${TONE.label} text-ink-body`}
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
    ? shelf.films.reduce((n, film) => n + Number(watched.has(film.id)), 0)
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
            key={film.id}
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
        <CompanyPart as="li" index={index} key={film.id} name="film">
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

function useCatalogue(company: number, initial: CompanyPage) {
  const [sort, setSort] = useState<CompanySort>(COMPANY_DEFAULT_SORT);
  const [shelf, setShelf] = useState(initial);
  const films = useMemo(() => unique(shelf.films), [shelf.films]);
  const {
    busy,
    pending: loading,
    run,
  } = useTask({
    fallback: "Couldn't load these movies. Please try again",
    name: "Company films",
  });

  const load = useCallback(
    async (page: number, nextSort: CompanySort) => {
      const more = page > 1;
      const result = await run(
        () => getCompanyFilmsAction(company, page, nextSort),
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
    },
    [company, run],
  );

  const [inView, setInView] = useState(false);
  const watch = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) =>
      setInView(Boolean(entry?.isIntersecting)),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const hasMore = shelf.page < shelf.totalPages;
  const loadMore = useCallback(() => {
    if (loading || !hasMore) return;
    void load(shelf.page + 1, sort);
  }, [hasMore, load, loading, shelf.page, sort]);

  const chooseSort = (next: CompanySort) => {
    if (loading || next === sort) return;
    setSort(next);
    void load(1, next);
  };

  return {
    chooseSort,
    films,
    hasMore,
    inView,
    loading,
    loadingMore: busy("more"),
    loadMore,
    sort,
    watch,
  };
}

function MoreFilmsAction({
  loading,
  onClick,
}: {
  loading: boolean;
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
        <ActionLabel>More films</ActionLabel>
      </Button>
    </DockAction>
  );
}

function CatalogueSection({ catalogue }: { catalogue: Catalogue }) {
  const { chooseSort, films, loading, sort, watch } = catalogue;
  return (
    <CompanySection className="flex w-full flex-col" cue="catalogue">
      <CompanyHeading
        aside={
          <SegmentedControl
            ariaLabel="Order of films"
            items={COMPANY_SORTS.map((option) => ({
              disabled: loading,
              key: option.key,
              label: option.label,
            }))}
            onChange={chooseSort}
            value={sort}
          />
        }
        title="All films"
      />
      <div ref={watch}>
        {films.length > 0 ? (
          <FilmGrid films={films} />
        ) : (
          <p className="py-fib-6 text-center type-body text-ink-muted">
            No films from this company yet.
          </p>
        )}
      </div>
    </CompanySection>
  );
}

export function CompanyView({
  company,
  ink,
  opening,
}: {
  company: CompanyDetails;
  ink: LogoInk;
  opening: CompanyShelves;
}): JSX.Element {
  const departure = useDeparture()?.href;
  const { backdrop, catalogue: initial, shelves, since } = opening;
  const total = initial.totalResults;
  const catalogue = useCatalogue(company.id, initial);
  const { films, hasMore, inView, loadingMore, loadMore } = catalogue;
  const ids = useMemo(
    () => [
      ...new Set(
        [...shelves.flatMap((row) => row.films), ...films].map(
          (film) => film.id,
        ),
      ),
    ],
    [films, shelves],
  );
  const action = useMemo(
    () =>
      hasMore && inView ? (
        <MoreFilmsAction loading={loadingMore} onClick={loadMore} />
      ) : undefined,
    [hasMore, inView, loadMore, loadingMore],
  );
  const still = tmdbImageUrl("backdrop", backdrop, "original");

  usePage({
    title: company.name,
    dock: {
      action,
      description: describeCompany(company, total) || "Production company",
      icon: tmdbImageUrl("logo", company.logoPath, "w92") ?? COMPANY_ICON,
      name: `company-${company.id}`,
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
            {still ? <DetailBackdrop src={still} tall /> : null}
            <div className={pageBodyClass(Boolean(still), true)}>
              <CompanyHero
                company={company}
                films={total}
                ink={ink}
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
                <CatalogueSection catalogue={catalogue} />
              </div>
            </div>
          </div>
        </main>
      </SeenProvider>
    </CompanyStage>
  );
}
