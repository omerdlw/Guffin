"use client";

import { type JSX, useEffect, useState } from "react";
import { report } from "@omerdlw/base-framework/utils";
import { cn } from "@/design/tokens";
import { formatCompact } from "@/lib/format";
import { accountHref, listHref } from "@/lib/site";
import { loadListPreview } from "./actions";
import {
  countTitles,
  LIST_KINDS,
  LIST_PREVIEW_SHOWN,
  type ListEntry,
  type ListKind,
  type ListPreviewData,
} from "./model";
import { Avatar } from "@/design/primitives/avatar";
import { defineSurface } from "@/design/dock/define";
import { DockLink } from "@/design/dock/link";
import { SurfaceHeader, SurfaceHeaderAction } from "@/design/dock/header";
import { Icon } from "@/design/primitives/icon";
import { MoviePosterLink } from "@/design/primitives/media-card";
import {
  SURFACE_META,
  SURFACE_PANEL,
  SURFACE_TITLE,
  SurfaceLoading,
  SurfaceNote,
  SurfacePart,
  SurfaceStage,
  SurfaceSwap,
} from "@/design/dock/surface";

type Entries =
  | { status: "error" }
  | { status: "loading" }
  | { items: ListEntry[]; status: "ready" };

export const listPreviewSurface = defineSurface<{ data: ListPreviewData }>({
  component: ListPreviewSurface,
  description: ({ data }) => `@${data.owner.username}`,
  icon: "solar:list-bold",
  title: "List",
  width: 560,
});

function Poster({
  entry,
  kind,
  onNavigate,
}: {
  entry: ListEntry;
  kind: ListKind;
  onNavigate?: () => void;
}): JSX.Element {
  return (
    <MoviePosterLink
      href={LIST_KINDS[kind].href(entry.tmdbId)}
      movie={{
        id: entry.tmdbId,
        posterPath: entry.posterPath,
        title: entry.title,
        year: entry.year ? Number(entry.year) : null,
      }}
      onNavigated={onNavigate}
      radius={10}
      sizes="160px"
    />
  );
}

function Posters({
  entries,
  kind,
  onNavigate,
}: {
  entries: Entries;
  kind: ListKind;
  onNavigate?: () => void;
}): JSX.Element {
  if (entries.status === "loading") return <SurfaceLoading />;
  if (entries.status === "error") {
    return (
      <SurfacePart name="note">
        <SurfaceNote
          description="Please try again in a moment"
          icon="solar:danger-bold"
          title="Couldn't load this list"
        />
      </SurfacePart>
    );
  }
  if (entries.items.length === 0) {
    return (
      <SurfacePart name="note">
        <SurfaceNote icon="solar:list-bold" title="This list is empty" />
      </SurfacePart>
    );
  }
  /*
   * Six to a row on a wide card, three on a narrow one; a short row is
   * centred, so a list of four does not lean to one side.
   */
  return (
    <ul className="flex flex-wrap justify-center gap-2">
      {entries.items.map((entry, index) => (
        <SurfacePart
          as="li"
          className="min-w-0 basis-[calc((100%-1rem)/3)] @md:basis-[calc((100%-2.5rem)/6)]"
          index={index}
          key={entry.tmdbId}
          name="row"
        >
          <Poster entry={entry} kind={kind} onNavigate={onNavigate} />
        </SurfacePart>
      ))}
    </ul>
  );
}

function ListPreviewSurface({
  close,
  data,
}: {
  close?: () => void;
  data: ListPreviewData;
}): JSX.Element {
  const [entries, setEntries] = useState<Entries>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    loadListPreview({ listId: data.id })
      .then((page) => {
        if (cancelled) return;
        setEntries({
          items: page.items.slice(0, LIST_PREVIEW_SHOWN),
          status: "ready",
        });
      })
      .catch((error) => {
        if (cancelled) return;
        report("ListPreviewSurface load", error);
        setEntries({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [data.id]);

  const href = listHref(data.owner.username, data.slug);
  const hasMore = data.itemsCount > LIST_PREVIEW_SHOWN;

  return (
    <SurfaceStage>
      <SurfaceHeader>
        <SurfaceHeaderAction
          href={href}
          icon="solar:list-bold"
          label={
            hasMore
              ? `${LIST_KINDS[data.kind].all} · ${formatCompact(data.itemsCount)}`
              : "Open list"
          }
          onNavigated={close}
          text
        />
      </SurfaceHeader>
      <SurfacePart name="item">
        <article className={cn(SURFACE_PANEL, "flex flex-col gap-4 p-4")}>
          <header className="flex items-center gap-3">
            <DockLink
              className="flex shrink-0"
              href={accountHref(data.owner.username)}
              onNavigated={close}
            >
              <Avatar
                className="rounded-full"
                name={data.owner.displayName}
                size={40}
                src={data.owner.avatarUrl ?? undefined}
              />
            </DockLink>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={SURFACE_TITLE}>{data.title}</span>
              <span className={cn(SURFACE_META, "flex gap-1.5")}>
                <DockLink
                  className="truncate hover:text-content"
                  href={accountHref(data.owner.username)}
                  onNavigated={close}
                >
                  {data.owner.displayName}
                </DockLink>
                <span aria-hidden="true">·</span>
                <span className="shrink-0 tabular-nums">
                  {countTitles(data.itemsCount, data.kind)}
                </span>
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-3 text-footnote text-content-tertiary tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Icon icon="solar:heart-bold" size={14} />
                {formatCompact(data.likesCount)}
              </span>
              {data.reviewsCount === null ? null : (
                <span className="inline-flex items-center gap-1">
                  <Icon icon="solar:chat-round-bold" size={14} />
                  {formatCompact(data.reviewsCount)}
                </span>
              )}
            </span>
          </header>

          {data.description ? (
            <p className="line-clamp-3 border-l-2 border-accent/40 pl-4 text-callout text-pretty text-content">
              {data.description}
            </p>
          ) : null}

          <SurfaceSwap cue="rows" id={entries.status}>
            <Posters entries={entries} kind={data.kind} onNavigate={close} />
          </SurfaceSwap>
        </article>
      </SurfacePart>
    </SurfaceStage>
  );
}
