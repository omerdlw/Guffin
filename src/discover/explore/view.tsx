"use client";

import { type JSX, useState } from "react";
import { useDockActionClass } from "@omerdlw/base-framework/dock";
import { usePage } from "@omerdlw/base-framework/kernel";
import { cn, PAGE_CLASS, RADIUS } from "@/design/tokens";
import { SeenMark, SeenProvider } from "@/social/diary/hooks";
import { SeriesPosterLink } from "@/screen/series/poster";
import { pluralize } from "@/lib/format";
import { useLoad, useTask } from "@/lib/hooks";
import { createStore } from "@/lib/store";
import { useStore } from "@/lib/use-store";
import { getExplorePageAction, getWatchPlatformsAction } from "./actions";
import { EXPLORE } from "./classes";
import {
  decadesUntil,
  EXPLORE_GENRES,
  EXPLORE_ICON,
  EXPLORE_KINDS,
  EXPLORE_RATINGS,
  EXPLORE_REGIONS,
  EXPLORE_SORTS,
  EXPLORE_TITLE,
  type ExploreFilters,
  type ExploreKind,
  type ExplorePage,
  type ExploreSort,
  type ExploreTitle,
  exploreHref,
} from "./model";
import { ExplorePart, ExploreSection, ExploreStage } from "./theme";
import { ActionIcon, ActionLabel } from "@/design/dock/action";
import { Button } from "@/design/primitives/button";
import { DockAction } from "@/design/dock/surface";
import { DockClear } from "@/design/dock/control";
import { MoviePosterLink } from "@/design/primitives/media-card";
import { Segmented } from "@/design/primitives/segmented";
import { Select } from "@/design/primitives/select";

const INTRO = "Films and series by genre, decade, rating and where to watch.";

/** Shared with the where-to-watch panel on a film page. */
const REGION_KEY = "guffin:watch-region";

const FALLBACK_REGION = "US";

const ANY = "";

let regionNames: Intl.DisplayNames | undefined;

const regionName = (code: string): string => {
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
};

const ownRegion = createStore<string | null>(
  () => {
    try {
      const saved = localStorage.getItem(REGION_KEY);
      if (saved && /^[A-Z]{2}$/.test(saved)) return saved;
    } catch {}
    const own = navigator.language.split("-")[1]?.toUpperCase();
    return own && /^[A-Z]{2}$/.test(own) ? own : FALLBACK_REGION;
  },
  { server: null },
);

function keepRegion(code: string): void {
  ownRegion.set(code);
  try {
    localStorage.setItem(REGION_KEY, code);
  } catch {}
}

const keyOf = (title: ExploreTitle) => `${title.kind ?? "movie"}-${title.id}`;

const unique = (titles: readonly ExploreTitle[]) => {
  const seen = new Set<string>();
  return titles.filter(
    (title) => !seen.has(keyOf(title)) && seen.add(keyOf(title)),
  );
};

const idOf = (value: string): number | null =>
  value === ANY ? null : Number(value);

function useExplore(first: ExploreFilters, initial: ExplorePage) {
  const [filters, setFilters] = useState(first);
  const [shelf, setShelf] = useState(initial);
  const {
    busy,
    pending: loading,
    run,
  } = useTask({
    fallback: "Couldn't load these titles. Please try again",
    name: "Discover",
  });

  const load = async (next: ExploreFilters, page: number) => {
    const more = page > 1;
    const result = await run(() => getExplorePageAction(next, page), {
      key: more ? "more" : "filter",
    });
    if (!result) return;
    setShelf((current) =>
      more
        ? { ...result.page, films: [...current.films, ...result.page.films] }
        : result.page,
    );
  };

  const keep = (next: ExploreFilters) => {
    setFilters(next);
    window.history.replaceState(window.history.state, "", exploreHref(next));
  };

  /** Changes the filters and loads the first page they find. */
  const choose = (change: Partial<ExploreFilters>) => {
    if (loading) return;
    const next = { ...filters, ...change };
    keep(next);
    void load(next, 1);
  };

  /** A new region only changes the results when a platform is picked. */
  const chooseRegion = (region: string) => {
    if (filters.provider !== null) choose({ provider: null, region });
    else if (filters.region !== null) keep({ ...filters, region: null });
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
    void load(filters, shelf.page + 1);
  };

  return {
    choose,
    chooseRegion,
    filters,
    hasMore,
    inView,
    loading,
    loadingMore: busy("more"),
    loadMore,
    shelf,
    titles: unique(shelf.films),
    watch,
  };
}

function MoreAction({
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

function Platforms({
  disabled,
  kind,
  onChange,
  provider,
  region,
}: {
  disabled: boolean;
  kind: ExploreKind;
  onChange: (provider: number | null) => void;
  provider: number | null;
  region: string | null;
}) {
  const loaded = useLoad(
    region ? `${kind}:${region}` : null,
    () => getWatchPlatformsAction(kind, region ?? FALLBACK_REGION),
    {
      fallback: "Couldn't load the platforms. Please try again",
      name: "Watch platforms",
    },
  );
  const platforms = loaded.status === "ready" ? loaded.data.platforms : [];
  return (
    <Select
      ariaLabel="Platform"
      disabled={disabled || loaded.status !== "ready"}
      onChange={(value) => onChange(idOf(value))}
      options={[
        { label: "All platforms", value: ANY },
        ...platforms.map((platform) => ({
          label: platform.name,
          value: String(platform.id),
        })),
      ]}
      shape="pill"
      size="sm"
      value={provider === null ? ANY : String(provider)}
    />
  );
}

function Filters({
  choose,
  chooseRegion,
  filters,
  loading,
  region,
}: {
  choose: (change: Partial<ExploreFilters>) => void;
  chooseRegion: (region: string) => void;
  filters: ExploreFilters;
  loading: boolean;
  region: string | null;
}) {
  const regions = [
    ...new Set([...EXPLORE_REGIONS, ...(region ? [region] : [])]),
  ].sort((a, b) => regionName(a).localeCompare(regionName(b)));

  return (
    <ExplorePart className={EXPLORE.filters} name="filters">
      <Segmented
        ariaLabel="Films or series"
        items={EXPLORE_KINDS.map((kind) => ({
          disabled: loading,
          key: kind.key,
          label: kind.label,
        }))}
        onChange={(kind: ExploreKind) => {
          if (kind !== filters.kind) choose({ genre: null, kind });
        }}
        value={filters.kind}
      />
      <Select
        ariaLabel="Genre"
        disabled={loading}
        onChange={(value) => choose({ genre: idOf(value) })}
        options={[
          { label: "All genres", value: ANY },
          ...EXPLORE_GENRES[filters.kind].map((genre) => ({
            label: genre.name,
            value: String(genre.id),
          })),
        ]}
        shape="pill"
        size="sm"
        value={filters.genre === null ? ANY : String(filters.genre)}
      />
      <Select
        ariaLabel="Decade"
        disabled={loading}
        onChange={(value) => choose({ decade: idOf(value) })}
        options={[
          { label: "Any year", value: ANY },
          ...decadesUntil(new Date().getFullYear()).map((decade) => ({
            label: `${decade}s`,
            value: String(decade),
          })),
        ]}
        shape="pill"
        size="sm"
        value={filters.decade === null ? ANY : String(filters.decade)}
      />
      <Select
        ariaLabel="Rating"
        disabled={loading}
        onChange={(value) => choose({ rating: idOf(value) })}
        options={[
          { label: "Any rating", value: ANY },
          ...EXPLORE_RATINGS.map((rating) => ({
            label: `${rating}+ rating`,
            value: String(rating),
          })),
        ]}
        shape="pill"
        size="sm"
        value={filters.rating === null ? ANY : String(filters.rating)}
      />
      <Select
        ariaLabel="Watch region"
        disabled={loading || region === null}
        onChange={(code) => {
          keepRegion(code);
          chooseRegion(code);
        }}
        options={regions.map((code) => ({
          label: regionName(code),
          text: regionName(code),
          value: code,
        }))}
        placeholder="Region"
        shape="pill"
        size="sm"
        value={region ?? undefined}
      />
      <Platforms
        disabled={loading}
        kind={filters.kind}
        onChange={(provider) =>
          choose({ provider, region: provider === null ? null : region })
        }
        provider={filters.provider}
        region={region}
      />
      <Segmented
        ariaLabel="Order"
        kind="value"
        items={EXPLORE_SORTS.map((sort) => ({
          disabled: loading,
          key: sort.key,
          label: sort.label,
        }))}
        onChange={(sort: ExploreSort) => {
          if (sort !== filters.sort) choose({ sort });
        }}
        value={filters.sort}
      />
    </ExplorePart>
  );
}

function Poster({ title }: { title: ExploreTitle }) {
  const sizes = "(min-width: 1024px) 160px, (min-width: 640px) 22vw, 30vw";
  if (title.kind === "series") {
    return (
      <SeriesPosterLink
        radius={RADIUS.tile}
        seasons={title.seasons}
        series={{
          id: title.id,
          posterPath: title.posterPath,
          title: title.title,
          year: title.releaseYear,
        }}
        sizes={sizes}
      />
    );
  }
  return (
    <MoviePosterLink
      movie={{
        id: title.id,
        posterPath: title.posterPath,
        title: title.title,
        year: title.releaseYear,
      }}
      overlay={<SeenMark id={title.id} />}
      radius={RADIUS.tile}
      sizes={sizes}
    />
  );
}

export function ExploreView({
  filters: first,
  page,
}: {
  filters: ExploreFilters;
  page: ExplorePage;
}): JSX.Element {
  const explore = useExplore(first, page);
  const { choose, filters, hasMore, inView, loading, shelf, titles, watch } =
    explore;
  const own = useStore(ownRegion);
  const region = filters.region ?? own;
  const series = filters.kind === "series";
  const noun = series ? "series" : "films";
  const ids = titles
    .filter((title) => title.kind !== "series")
    .map((title) => title.id);

  usePage({
    dock: {
      action:
        hasMore && inView ? (
          <MoreAction
            loading={explore.loadingMore}
            noun={noun}
            onClick={explore.loadMore}
          />
        ) : undefined,
      description: "Films and series by genre, year and platform",
      icon: EXPLORE_ICON,
      name: "discover",
      title: EXPLORE_TITLE,
    },
  });

  return (
    <ExploreStage>
      <SeenProvider ids={ids}>
        <main className={`ui-scene ${PAGE_CLASS}`} id="main">
          <DockClear extra="2rem" />
          <div className={EXPLORE.shell}>
            <header className="flex flex-col">
              <ExplorePart as="h1" className={EXPLORE.title} name="title">
                {EXPLORE_TITLE}
              </ExplorePart>
              <ExplorePart as="p" className={EXPLORE.intro} name="intro">
                {INTRO}
              </ExplorePart>
            </header>
            <Filters
              choose={choose}
              chooseRegion={explore.chooseRegion}
              filters={filters}
              loading={loading}
              region={region}
            />
            <ExploreSection cue="results">
              <ExplorePart as="p" className={EXPLORE.count} name="count">
                {series
                  ? pluralize(shelf.totalResults, "series", "series")
                  : pluralize(shelf.totalResults, "film")}
              </ExplorePart>
              <div
                aria-busy={loading}
                className={cn(loading && "opacity-60")}
                ref={watch}
              >
                {titles.length > 0 ? (
                  <ul className={EXPLORE.grid}>
                    {titles.map((title, index) => (
                      <ExplorePart
                        as="li"
                        index={index}
                        key={keyOf(title)}
                        name="film"
                      >
                        <Poster title={title} />
                      </ExplorePart>
                    ))}
                  </ul>
                ) : (
                  <p className={EXPLORE.empty}>
                    No {noun} match these filters. Try fewer of them.
                  </p>
                )}
              </div>
            </ExploreSection>
          </div>
        </main>
      </SeenProvider>
    </ExploreStage>
  );
}
