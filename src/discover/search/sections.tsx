"use client";

import { memo, type ReactNode } from "react";
import { cn, RADIUS, TONE, WELL } from "@/design/tokens";
import { SeriesPosterLink } from "@/screen/series/poster";
import {
  SEARCH_OVERVIEW,
  SEARCH_PER_PAGE,
  type SearchScope,
  type SearchSection,
  type SearchType,
} from "./model";
import { SearchPart, SearchText } from "./theme";
import {
  ListResultRow,
  PersonResultRow,
  ReviewResultRow,
  UserResultRow,
} from "./results";
import { Button } from "@/design/primitives/button";
import { ComboboxItem } from "@/design/primitives/combobox";
import { Icon } from "@/design/primitives/icon";
import { SKELETON, SkeletonBlock } from "@/design/primitives/skeleton";
import {
  MoviePosterLink,
  MoviePosterPlaceholder,
} from "@/design/primitives/media-card";

const SEARCH_GROUP_LABELS: Readonly<Record<SearchType, string>> = {
  lists: "Lists",
  movies: "Movies",
  people: "People",
  reviews: "Reviews",
  series: "Series",
  users: "Users",
};

const RESULT_POSTER_GRID = "grid grid-cols-4 gap-2.5";

const ROW_LIST = "flex flex-col gap-0.5 rounded-card p-1";
const RESULT_ROW_LIST = cn(ROW_LIST, WELL);
const SKELETON_ROW_LIST = cn(ROW_LIST, SKELETON.soft);

function Option({
  active,
  children,
  halo = false,
  index,
  onTake,
  value,
}: {
  active: boolean;
  children: ReactNode;
  halo?: boolean;
  index: number;
  onTake: () => void;
  value: string;
}) {
  return (
    <ComboboxItem
      aria-selected={active}
      className="relative isolate min-w-0"
      data-active={active ? "" : undefined}
      data-kind={halo ? "tile" : "row"}
      onClick={(event) => {
        // A pointer lands on the link inside; Enter clicks the row itself.
        if (!(event.target as Element).closest("a")) onTake();
      }}
      value={value}
    >
      {/* The row's own id is Base UI's; the sheet finds it by this one. */}
      <div
        className="relative z-10 min-w-0"
        data-kind={halo ? "tile" : "row"}
        id={value}
      >
        <SearchPart
          className="block min-w-0"
          index={index}
          name={halo ? "tile" : "row"}
        >
          {children}
        </SearchPart>
      </div>
    </ComboboxItem>
  );
}

function Spacers({ count, kind }: { count: number; kind: "poster" | "row" }) {
  if (count <= 0) return null;
  return Array.from({ length: count }, (_, index) =>
    kind === "poster" ? (
      <li aria-hidden="true" className="invisible min-w-0" inert key={index}>
        <MoviePosterPlaceholder />
      </li>
    ) : (
      <li aria-hidden="true" className="h-16" key={index} />
    ),
  );
}

function rowsOf(
  section: Exclude<SearchSection, { kind: "movies" | "series" }>,
  onNavigated: () => void,
  query: string,
): { key: string | number; node: ReactNode }[] {
  switch (section.kind) {
    case "people":
      return section.hits.map((hit) => ({
        key: hit.id,
        node: (
          <PersonResultRow
            onNavigated={onNavigated}
            person={hit}
            query={query}
          />
        ),
      }));
    case "users":
      return section.hits.map((hit) => ({
        key: hit.id,
        node: (
          <UserResultRow onNavigated={onNavigated} query={query} user={hit} />
        ),
      }));
    case "lists":
      return section.hits.map((hit) => ({
        key: hit.id,
        node: (
          <ListResultRow list={hit} onNavigated={onNavigated} query={query} />
        ),
      }));
    case "reviews":
      return section.hits.map((hit) => ({
        key: hit.id,
        node: (
          <ReviewResultRow
            onNavigated={onNavigated}
            query={query}
            review={hit}
          />
        ),
      }));
  }
}

export const Section = memo(function Section({
  active,
  lead,
  onMore,
  onNavigated,
  onTake,
  optionId,
  query,
  section,
  spacers,
  start,
  titled,
  total,
}: {
  active: number;
  lead: number;
  onMore?: () => void;
  onNavigated: () => void;
  onTake: (index: number) => void;
  optionId: (index: number) => string;
  query: string;
  section: SearchSection;
  spacers: number;
  start: number;
  titled: boolean;
  total: number;
}) {
  const label = SEARCH_GROUP_LABELS[section.kind];
  const option = (
    offset: number,
    children: ReactNode,
    key: string | number,
    halo = false,
  ) => (
    <Option
      active={offset === active}
      halo={halo}
      index={lead + 1 + offset}
      key={key}
      onTake={() => onTake(start + offset)}
      value={optionId(start + offset)}
    >
      {children}
    </Option>
  );

  const list =
    section.kind === "movies" ? (
      <ul aria-label={label} className={RESULT_POSTER_GRID} role="group">
        {section.hits.map((hit, offset) =>
          option(
            offset,
            <MoviePosterLink
              detail={hit.originalTitle}
              movie={hit}
              onNavigated={onNavigated}
              radius={RADIUS.tile}
              sizes="110px"
            />,
            hit.id,
            true,
          ),
        )}
        <Spacers count={spacers} kind="poster" />
      </ul>
    ) : section.kind === "series" ? (
      <ul aria-label={label} className={RESULT_POSTER_GRID} role="group">
        {section.hits.map((hit, offset) =>
          option(
            offset,
            <SeriesPosterLink
              detail={hit.originalTitle}
              onNavigated={onNavigated}
              radius={RADIUS.tile}
              seasons={hit.seasons}
              series={hit}
              sizes="110px"
            />,
            hit.id,
            true,
          ),
        )}
        <Spacers count={spacers} kind="poster" />
      </ul>
    ) : (
      <ul aria-label={label} className={RESULT_ROW_LIST} role="group">
        {rowsOf(section, onNavigated, query).map(({ key, node }, offset) =>
          option(offset, node, key),
        )}
        <Spacers count={spacers} kind="row" />
      </ul>
    );

  if (!titled) return list;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-4 items-center justify-between px-1 text-content-tertiary">
        <SearchText
          className={TONE.label}
          index={lead}
          part="label"
          text={label}
        />
        <SearchPart
          as="span"
          className="text-caption font-semibold tabular-nums"
          index={lead}
          name="count"
        >
          {onMore && total > section.hits.length ? (
            <Button
              aria-label={`See all ${total} ${label.toLowerCase()}`}
              className="flex items-center gap-1 text-content-tertiary hover:text-content"
              data-slot="more"
              onClick={onMore}
            >
              {total}
              <Icon icon="solar:alt-arrow-right-linear" size={12} />
            </Button>
          ) : (
            total
          )}
        </SearchPart>
      </div>
      {list}
    </div>
  );
});

function SkeletonHeader() {
  return (
    <div className="flex h-4 items-center justify-between px-1">
      <SkeletonBlock className="h-2 w-14 rounded-full" />
      <SkeletonBlock className="h-2 w-4 rounded-full" />
    </div>
  );
}

function SkeletonRows({ count }: { count: number }) {
  return (
    <div className={SKELETON_ROW_LIST}>
      {Array.from({ length: count }, (_, index) => (
        <div className="flex h-16 items-center gap-3 p-2 pr-4" key={index}>
          <SkeletonBlock className="h-12 w-8 shrink-0 rounded-thumb" />
          <div className="flex flex-1 flex-col gap-2">
            <SkeletonBlock className="h-3 w-1/2 rounded-full" />
            <SkeletonBlock className="h-2.5 w-3/4 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

function SkeletonPosters({ count }: { count: number }) {
  return (
    <div className={RESULT_POSTER_GRID}>
      {Array.from({ length: count }, (_, index) => (
        <SkeletonBlock
          className="aspect-poster w-full rounded-tile"
          key={index}
        />
      ))}
    </div>
  );
}

export function ResultsSkeleton({ scope }: { scope: SearchScope }) {
  if (scope === "all") {
    return (
      <div aria-hidden="true" className="-mx-1 flex flex-col gap-4 p-1">
        <div className="flex flex-col gap-2">
          <SkeletonHeader />
          <SkeletonPosters count={SEARCH_OVERVIEW.movies} />
        </div>
        <div className="flex flex-col gap-2">
          <SkeletonHeader />
          <SkeletonRows count={SEARCH_OVERVIEW.people} />
        </div>
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="-mx-1 p-1">
      {scope === "movies" || scope === "series" ? (
        <SkeletonPosters count={SEARCH_PER_PAGE[scope]} />
      ) : (
        <SkeletonRows count={SEARCH_PER_PAGE[scope]} />
      )}
    </div>
  );
}

export function PagerButton({
  direction,
  disabled,
  onClick,
}: {
  direction: "next" | "previous";
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      aria-label={direction === "next" ? "Next page" : "Previous page"}
      className="disabled:pointer-events-none disabled:opacity-40"
      disabled={disabled}
      icon
      intent="neutral"
      onClick={onClick}
      shape="pill"
      size="sm"
    >
      <Icon
        icon={
          direction === "next"
            ? "solar:alt-arrow-right-linear"
            : "solar:alt-arrow-left-linear"
        }
        size={16}
      />
    </Button>
  );
}
