"use client";

import { type JSX, useState } from "react";
import { cn, RADIUS, WELL, WELL_HOVER } from "@/design/tokens";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { useLoad } from "@/lib/hooks";
import { createStore } from "@/lib/store";
import { useStore } from "@/lib/use-store";
import {
  getSeriesWatchProvidersAction,
  getWatchProvidersAction,
} from "./actions";
import type { ProviderEntry, RegionProviders } from "./model";
import { defineSurface } from "@/design/dock/define";
import { ExternalLink } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";
import { MediaCard } from "@/design/primitives/media-card";
import { Select } from "@/design/primitives/select";
import {
  SURFACE_META,
  SURFACE_SCROLL,
  SURFACE_STACK,
  SURFACE_TEXT,
  SURFACE_TITLE,
  SurfaceLoading,
  SurfaceNote,
  SurfacePart,
  SurfaceStage,
  SurfaceSwap,
} from "@/design/dock/surface";
import { SurfaceHeader, SurfaceHeaderPane } from "@/design/dock/header";
import { Segmented } from "@/design/primitives/segmented";

interface WatchProvidersData {
  kind?: "movie" | "series";
  movieId: number;
  title: string;
}

type ProviderCategory = "stream" | "rent" | "buy" | "free";

const PROVIDER_CATEGORIES: readonly {
  key: ProviderCategory;
  label: string;
}[] = [
  { key: "stream", label: "Stream" },
  { key: "rent", label: "Rent" },
  { key: "buy", label: "Buy" },
  { key: "free", label: "Free" },
];

const PROVIDER_SEARCH_URLS: readonly [RegExp, (q: string) => string][] = [
  [/netflix/i, (q) => `https://www.netflix.com/search?q=${q}`],
  [/prime|amazon/i, (q) => `https://www.primevideo.com/search?phrase=${q}`],
  [/apple|itunes/i, (q) => `https://tv.apple.com/search?term=${q}`],
  [
    /google play/i,
    (q) => `https://play.google.com/store/search?q=${q}&c=movies`,
  ],
  [
    /youtube/i,
    (q) => `https://www.youtube.com/results?search_query=${q}+full+movie`,
  ],
  [/disney/i, (q) => `https://www.disneyplus.com/search?q=${q}`],
  [/\bmax\b|hbo/i, (q) => `https://play.max.com/search?q=${q}`],
  [/paramount/i, (q) => `https://www.paramountplus.com/search/?query=${q}`],
  [/peacock/i, (q) => `https://www.peacocktv.com/search?q=${q}`],
  [/hulu/i, (q) => `https://www.hulu.com/search?q=${q}`],
  [/mubi/i, (q) => `https://mubi.com/search?query=${q}`],
  [/tubi/i, (q) => `https://tubitv.com/search/${q}`],
  [/pluto/i, (q) => `https://pluto.tv/search/details?q=${q}`],
  [/crunchyroll/i, (q) => `https://www.crunchyroll.com/search?q=${q}`],
];

/*
 * Tiles sit in rows of three, or two when that leaves no tile alone (two,
 * four), and a short last row is centred under the full ones: the grid stays
 * symmetric about the card's middle whatever the count.
 */
const PROVIDER_ROW = {
  2: "basis-[calc((100%-0.625rem)/2)]",
  3: "basis-[calc((100%-1.25rem)/3)]",
} as const;

function providerColumns(count: number): keyof typeof PROVIDER_ROW {
  return count === 2 || count === 4 ? 2 : 3;
}

const PROVIDER_TILE =
  "group/tile relative flex min-w-0 rounded-card text-content-secondary hover:text-content";

const PROVIDER_LAYOUT = {
  hero: "items-center gap-4 p-3 pr-5",
  grid: "flex-col items-center gap-3 px-2 pt-5 pb-4",
} as const;

/* Logos sit at 56 to 64px: the original can be thousands of pixels wide. */
const PROVIDER_LOGO_WIDTHS = ["w92", "w154", "w185", "w300"] as const;

const PROVIDER_LOGO = {
  hero: "size-16",
  grid: "size-14",
} as const;

function providerHref(
  provider: ProviderEntry,
  title: string,
  region: RegionProviders,
  kind: "movie" | "series" = "movie",
): string | null {
  const q = encodeURIComponent(title.trim());
  const match = PROVIDER_SEARCH_URLS.find(([pattern]) =>
    pattern.test(provider.name),
  );
  if (match && q) {
    const url = match[1](q);
    return kind === "series"
      ? url.replace("+full+movie", "+full+series").replace("&c=movies", "&c=tv")
      : url;
  }
  return region.link;
}

const REGION_SELECT = {
  root: "w-auto shrink-0",
  trigger:
    "h-control-sm w-auto gap-1.5 rounded-full px-3 text-footnote font-medium text-content-secondary hover:text-content aria-expanded:text-content **:data-name:hidden",
  chevron: "size-3 text-(length:--text-footnote)",
  content: "w-60 max-h-menu **:data-code:hidden",
  option: "rounded-inset",
};

function RegionSelect({
  codes,
  onChange,
  value,
}: {
  codes: readonly string[];
  onChange: (code: string) => void;
  value: string;
}): JSX.Element {
  const options = codes.map((code) => ({
    label: (
      <span className="flex min-w-0 items-center gap-2">
        <span aria-hidden="true">{flagOf(code)}</span>
        <span className="truncate" data-name="">
          {regionName(code)}
        </span>
        <span data-code="">{code}</span>
      </span>
    ),
    text: regionName(code),
    value: code,
  }));
  return (
    <Select
      ariaLabel="Region"
      className={REGION_SELECT.root}
      classNames={REGION_SELECT}
      disabled={codes.length === 0}
      onChange={onChange}
      options={options}
      placeholder={<Icon icon="solar:global-linear" size={14} />}
      value={value || undefined}
    />
  );
}

export const watchProvidersSurface = defineSurface<{
  data: WatchProvidersData;
}>({
  component: WatchProvidersSurface,
  description: "Where this title can be watched",
  icon: "solar:tv-bold",
  title: "Where to Watch",
});

function ProviderTile({
  href,
  layout,
  provider,
}: {
  href: string | null;
  layout: keyof typeof PROVIDER_LAYOUT;
  provider: ProviderEntry;
}): JSX.Element {
  const hero = layout === "hero";
  const className = cn(
    PROVIDER_TILE,
    PROVIDER_LAYOUT[layout],
    href && "cursor-pointer",
  );
  const content = (
    <>
      <MediaCard
        aspect="free"
        className="shrink-0 shadow-raised"
        fallbackIcon="solar:tv-bold"
        fallbackIconSize={20}
        frameClassName={cn(
          PROVIDER_LOGO[layout],
          "ring-1 ring-border ring-inset",
        )}
        framed={false}
        image={{
          sizes: hero ? "64px" : "56px",
          src: tmdbImageUrl("logo", provider.logoPath, "w300"),
          srcSet:
            tmdbImageSrcSet("logo", provider.logoPath, PROVIDER_LOGO_WIDTHS) ??
            undefined,
        }}
        radius={hero ? RADIUS.card : RADIUS.tile}
      />
      {hero ? (
        <span className={SURFACE_TEXT}>
          <span className={SURFACE_TITLE}>{provider.name}</span>
          {href ? (
            <span
              className={cn(
                SURFACE_META,
                "group-hover/tile:text-content-secondary",
              )}
              data-slot="caption"
            >
              Open in {provider.name}
            </span>
          ) : null}
        </span>
      ) : (
        <span
          className="line-clamp-2 w-full text-center text-footnote font-medium text-balance"
          data-slot="caption"
        >
          {provider.name}
        </span>
      )}
      {href && hero ? (
        <Icon
          className="center text-content-quaternary"
          data-slot="icon"
          icon="solar:arrow-right-up-linear"
          size={16}
        />
      ) : null}
    </>
  );

  if (!href) return <div className={className}>{content}</div>;

  return (
    <ExternalLink className={className} href={href}>
      {content}
    </ExternalLink>
  );
}

function useWatchProviders(movieId: number, kind: "movie" | "series") {
  const read =
    kind === "series" ? getSeriesWatchProvidersAction : getWatchProvidersAction;
  return useLoad(`${kind}-${movieId}`, () => read(movieId), {
    fallback: "Couldn't load where to watch. Please try again",
    name: "WatchProvidersSurface load",
    stale: true,
  });
}

function countProviders(region: RegionProviders | null) {
  const counts = {
    buy: region?.buy.length ?? 0,
    free: region?.free.length ?? 0,
    rent: region?.rent.length ?? 0,
    stream: region?.stream.length ?? 0,
  };
  return { ...counts, total: Object.values(counts).reduce((a, b) => a + b, 0) };
}

function WatchProvidersNote(props: {
  description?: string;
  icon: string;
  title: string;
}): JSX.Element {
  return (
    <SurfacePart name="note">
      <SurfaceNote {...props} />
    </SurfacePart>
  );
}

function WatchProvidersSurface({
  data,
}: {
  data: WatchProvidersData;
}): JSX.Element {
  const kind = data.kind ?? "movie";
  const source = useWatchProviders(data.movieId, kind);
  const regions = source.status === "ready" ? source.data.regions : null;
  const [chosenCategory, setChosenCategory] = useState<ProviderCategory | null>(
    null,
  );

  const codes = Object.keys(regions ?? {}).sort((a, b) =>
    regionName(a).localeCompare(regionName(b)),
  );
  const selectedRegion = useWatchRegion(codes);
  const region = regions?.[selectedRegion] ?? null;
  const counts = countProviders(region);
  const visibleCategories = PROVIDER_CATEGORIES.filter(
    (category) => category.key !== "free" || counts.free > 0,
  );
  const activeCategory =
    chosenCategory ??
    visibleCategories.find((category) => counts[category.key] > 0)?.key ??
    "stream";
  const activeProviders = region?.[activeCategory] ?? [];

  const status =
    source.status === "ready" && (!region || counts.total === 0)
      ? "empty"
      : source.status;

  return (
    <SurfaceStage>
      <SurfaceHeader>
        <SurfaceHeaderPane>
          <Segmented
            ariaLabel="Kind of availability"
            items={visibleCategories.map((category) => ({
              count: counts[category.key],
              key: category.key,
              label: category.label,
            }))}
            onChange={setChosenCategory}
            value={activeCategory}
          />
        </SurfaceHeaderPane>
        <SurfaceHeaderPane>
          <RegionSelect
            codes={codes}
            onChange={pickRegion}
            value={selectedRegion}
          />
        </SurfaceHeaderPane>
      </SurfaceHeader>

      <SurfaceSwap className={SURFACE_STACK} cue="items" id={status}>
        {source.status === "error" ? (
          <WatchProvidersNote
            description={source.error}
            icon="solar:danger-bold"
            title="Couldn't load where to watch"
          />
        ) : source.status === "loading" ? (
          <SurfaceLoading />
        ) : !region || status === "empty" ? (
          <WatchProvidersNote
            description={`No service lists this ${kind === "series" ? "series" : "movie"} right now`}
            icon="solar:tv-bold"
            title="Not available"
          />
        ) : (
          <>
            <SurfacePart name="item">
              <div
                className={`${SURFACE_SCROLL} flex max-h-scroll-sm flex-col`}
              >
                {activeProviders.length > 0 ? (
                  <SurfaceSwap
                    className="flex flex-wrap justify-center gap-2.5"
                    cue="rows"
                    id={`${selectedRegion}-${activeCategory}`}
                  >
                    {activeProviders.map((provider, index) => (
                      <SurfacePart
                        className={cn(
                          `min-w-0 grow-0 rounded-card ${WELL} ${WELL_HOVER}`,
                          activeProviders.length === 1
                            ? "basis-full"
                            : PROVIDER_ROW[
                                providerColumns(activeProviders.length)
                              ],
                        )}
                        index={index}
                        key={provider.id}
                        name="tile"
                      >
                        <ProviderTile
                          href={providerHref(
                            provider,
                            data.title,
                            region,
                            kind,
                          )}
                          layout={
                            activeProviders.length === 1 ? "hero" : "grid"
                          }
                          provider={provider}
                        />
                      </SurfacePart>
                    ))}
                  </SurfaceSwap>
                ) : (
                  <SurfaceNote
                    description="Try another way to watch, or another region"
                    icon="solar:global-bold"
                    title={`Not in ${regionName(selectedRegion)}`}
                  />
                )}
              </div>
            </SurfacePart>
          </>
        )}
      </SurfaceSwap>
    </SurfaceStage>
  );
}

const FALLBACK_REGION = "US";
const REGION_KEY = "guffin:watch-region";

let regionNames: Intl.DisplayNames | undefined;

const regionName = (code: string): string => {
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
};

const flagOf = (code: string): string =>
  String.fromCodePoint(
    ...code.split("").map((char) => 127397 + char.charCodeAt(0)),
  );

const picked = createStore<string | null>(
  () => {
    try {
      return localStorage.getItem(REGION_KEY);
    } catch {
      return null;
    }
  },
  { server: null },
);

function pickRegion(code: string): void {
  picked.set(code);
  try {
    localStorage.setItem(REGION_KEY, code);
  } catch {}
}

function useWatchRegion(codes: readonly string[]): string {
  const chosen = useStore(picked);
  if (chosen && codes.includes(chosen)) return chosen;
  const language = typeof navigator === "undefined" ? "" : navigator.language;
  const own = language.split("-")[1]?.toUpperCase();
  if (own && codes.includes(own)) return own;
  return codes.includes(FALLBACK_REGION) ? FALLBACK_REGION : (codes[0] ?? "");
}
