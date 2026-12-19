"use client";

import { type JSX, type ReactNode, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@omerdlw/base-framework/notification";
import { report } from "@omerdlw/base-framework/utils";
import { Mark } from "@/social/account/settings/panel";
import { RATE_LIMITED } from "@/lib/result";
import { importLetterboxdAction } from "./actions";
import {
  collectFilms,
  EMPTY_COUNTS,
  EXPORT_LISTS,
  type ExportList,
  IMPORT_BATCH,
  IMPORT_MAX,
  type ImportBatchResult,
  type ImportCounts,
  type LetterboxdFile,
  type LetterboxdFilm,
  letterboxdFileOf,
} from "./model";
import { isZip, readZipText } from "./zip";
import { Button } from "@/design/primitives/button";
import { HighlightGroup, useHighlight } from "@/design/primitives/highlight";
import { Icon } from "@/design/primitives/icon";
import { ProgressRing } from "@/design/primitives/progress-ring";
import {
  GROUP_HIGHLIGHT,
  groupRowVariants,
  SURFACE_GROUP,
  SURFACE_META,
  SURFACE_PANEL,
  SURFACE_STACK,
  SURFACE_TEXT,
  SURFACE_TITLE,
} from "@/design/dock/surface";
import { cn, TONE } from "@/design/tokens";

type ImportState =
  | { status: "idle" }
  | { status: "reading" }
  | { done: number; status: "importing"; total: number }
  | { counts: ImportCounts; missing: string[]; status: "done"; total: number };

const COUNT_LABELS: Record<keyof ImportCounts, string> = {
  watched: "films marked watched",
  diary: "diary entries",
  reviews: "ratings and reviews",
  liked: "likes",
  watchlist: "films added to your watchlist",
};

const RETRY_WAIT_MS = 15_000;
const RETRIES = 3;
const MISSING_SHOWN = 50;

async function readExport(
  files: readonly File[],
): Promise<Map<LetterboxdFile, string>> {
  const found = new Map<LetterboxdFile, string>();
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (isZip(bytes)) {
      const texts = await readZipText(bytes, (name) =>
        Boolean(letterboxdFileOf(name)),
      );
      for (const [name, text] of texts) {
        const kind = letterboxdFileOf(name);
        if (kind) found.set(kind, text);
      }
      continue;
    }
    const kind = letterboxdFileOf(file.name);
    if (kind) found.set(kind, new TextDecoder().decode(bytes));
  }
  return found;
}

async function importBatch(
  films: LetterboxdFilm[],
): Promise<ImportBatchResult> {
  for (let attempt = 0; ; attempt++) {
    const result = await importLetterboxdAction(films);
    if (result.success) return result;
    if (result.error !== RATE_LIMITED || attempt === RETRIES)
      throw new Error(result.error);
    await new Promise((resolve) => setTimeout(resolve, RETRY_WAIT_MS));
  }
}

function Row({
  children,
  description,
  end,
  icon,
  id,
  title,
}: {
  children: (row: {
    className: string;
    content: ReactNode;
    highlight: ReturnType<typeof useHighlight>["props"];
  }) => JSX.Element;
  description: string;
  end?: ReactNode;
  icon: string;
  id: string;
  title: string;
}): JSX.Element {
  const highlight = useHighlight(id, GROUP_HIGHLIGHT);
  return children({
    className: groupRowVariants({
      action: true,
      className: "h-auto justify-start pr-4",
    }),
    content: (
      <>
        {highlight.node}
        <Mark icon={icon} />
        <span className={SURFACE_TEXT}>
          <span className={SURFACE_TITLE}>{title}</span>
          <span className={cn(SURFACE_META, "font-medium")}>{description}</span>
        </span>
        {end}
      </>
    ),
    highlight: highlight.props,
  });
}

function Summary({
  state,
}: {
  state: Extract<ImportState, { status: "done" }>;
}): JSX.Element {
  const matched = state.total - state.missing.length;
  const counts = (Object.keys(COUNT_LABELS) as (keyof ImportCounts)[]).filter(
    (key) => state.counts[key] > 0,
  );
  return (
    <div
      className={cn(
        SURFACE_PANEL,
        "flex flex-col gap-1.5 p-4 text-footnote text-content-secondary",
      )}
    >
      <span className="font-semibold text-content">
        Matched {matched} of {state.total} films
      </span>
      {counts.length > 0 ? (
        counts.map((key) => (
          <span key={key}>
            {state.counts[key]} {COUNT_LABELS[key]}
          </span>
        ))
      ) : (
        <span>Everything was already here, so nothing changed</span>
      )}
      {state.missing.length > 0 ? (
        <details className="mt-1">
          <summary className="cursor-pointer font-medium text-content">
            {state.missing.length} couldn&apos;t be matched
          </summary>
          <ul className="mt-1.5 flex flex-col gap-0.5 text-content-tertiary">
            {state.missing.slice(0, MISSING_SHOWN).map((name) => (
              <li key={name}>{name}</li>
            ))}
            {state.missing.length > MISSING_SHOWN ? (
              <li>and {state.missing.length - MISSING_SHOWN} more</li>
            ) : null}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function importDescription(state: ImportState): string {
  switch (state.status) {
    case "idle":
      return "The .zip from Letterboxd, or its CSV files";
    case "reading":
      return "Reading your files";
    case "importing":
      return `${state.done} of ${state.total} films`;
    case "done":
      return "Choose another export to import again";
  }
}

export function LetterboxdPanel(): JSX.Element {
  const router = useRouter();
  const toast = useToast();
  const picker = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<ImportState>({ status: "idle" });
  const busy = state.status === "reading" || state.status === "importing";

  const start = async (files: readonly File[]) => {
    setState({ status: "reading" });
    let films: LetterboxdFilm[];
    try {
      films = collectFilms(await readExport(files));
    } catch (error) {
      report("Letterboxd read", error);
      toast("Couldn't read that file. Pick the .zip Letterboxd sent you");
      setState({ status: "idle" });
      return;
    }
    if (films.length === 0) {
      toast("No films found. Pick the .zip Letterboxd sent you");
      setState({ status: "idle" });
      return;
    }
    if (films.length > IMPORT_MAX) {
      toast(`Imports can take up to ${IMPORT_MAX} films at a time`);
      setState({ status: "idle" });
      return;
    }

    const counts = { ...EMPTY_COUNTS };
    const missing: string[] = [];
    let done = 0;
    setState({ done, status: "importing", total: films.length });
    try {
      for (let first = 0; first < films.length; first += IMPORT_BATCH) {
        const batch = films.slice(first, first + IMPORT_BATCH);
        const result = await importBatch(batch);
        for (const key of Object.keys(counts) as (keyof ImportCounts)[])
          counts[key] += result.counts[key];
        missing.push(...result.missing);
        done += batch.length;
        setState({ done, status: "importing", total: films.length });
      }
    } catch (error) {
      report("Letterboxd import", error);
      toast(
        done > 0
          ? `Stopped after ${done} films. Import the same file again to finish`
          : "Couldn't import these films. Please try again",
      );
    }
    setState({ counts, missing, status: "done", total: done });
    router.refresh();
  };

  return (
    <div className={cn(SURFACE_STACK, "gap-4")}>
      <div className="flex flex-col gap-2">
        <p className={cn(TONE.label, "px-3 text-content-tertiary")}>Import</p>
        <HighlightGroup className={SURFACE_GROUP}>
          <Row
            description={importDescription(state)}
            end={
              state.status === "importing" ? (
                <span className="center shrink-0 text-content-tertiary">
                  <ProgressRing value={(state.done / state.total) * 100} />
                </span>
              ) : null
            }
            icon="solar:folder-open-bold"
            id="import"
            title={
              busy ? "Importing from Letterboxd" : "Import from Letterboxd"
            }
          >
            {({ className, content, highlight }) => (
              <Button
                className={className}
                disabled={busy}
                onClick={() => picker.current?.click()}
                {...highlight}
              >
                {content}
              </Button>
            )}
          </Row>
        </HighlightGroup>
        <input
          accept=".zip,.csv"
          className="hidden"
          multiple
          onChange={(event) => {
            const files = [...(event.currentTarget.files ?? [])];
            event.currentTarget.value = "";
            if (files.length > 0) void start(files);
          }}
          ref={picker}
          type="file"
        />
        {state.status === "done" ? <Summary state={state} /> : null}
      </div>
      <div className="flex flex-col gap-2">
        <p className={cn(TONE.label, "px-3 text-content-tertiary")}>Export</p>
        <HighlightGroup className={SURFACE_GROUP}>
          {(Object.keys(EXPORT_LISTS) as ExportList[]).map((list) => (
            <Row
              description={EXPORT_LISTS[list].description}
              end={
                <Icon
                  className="center shrink-0 text-content-tertiary group-hover:text-content"
                  icon="solar:document-text-bold"
                  size={16}
                />
              }
              icon="solar:clapperboard-play-bold"
              id={list}
              key={list}
              title={EXPORT_LISTS[list].title}
            >
              {({ className, content, highlight }) => (
                <a
                  className={className}
                  download={EXPORT_LISTS[list].file}
                  href={`/api/account/letterboxd?list=${list}`}
                  {...highlight}
                >
                  {content}
                </a>
              )}
            </Row>
          ))}
        </HighlightGroup>
        <p className={cn(SURFACE_META, "px-3 whitespace-normal")}>
          Letterboxd reads these files from its own import page.
        </p>
      </div>
    </div>
  );
}
