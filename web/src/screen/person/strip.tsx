"use client";

import { type CSSProperties, useState } from "react";
import { cn, PERSON_HERO, TONE } from "@/design/tokens";
import { useSeen } from "@/social/diary/hooks";
import { movieHref } from "@/lib/site";
import type { PersonFilm } from "./model";
import { PersonPart, PersonSection } from "./theme";
import { DockLink } from "@/design/dock/link";
import { cursorProps } from "@/motion/effects/cursor-props";

const MIN_BAR = 0.12;

const DENSE_FILMS = 90;

const LABEL_ROOM = 0.06;

interface Bar {
  decade: string | null;
  film: PersonFilm;
  height: number;
}

function layout(films: readonly PersonFilm[]) {
  const peak = Math.max(1, ...films.map((film) => film.impact));
  const room = Math.ceil(films.length * LABEL_ROOM);
  let labelled = -Infinity;
  let decade: number | null = null;

  const bars: Bar[] = films.map((film, index) => {
    const next = film.year === null ? decade : Math.floor(film.year / 10) * 10;
    const opens = next !== null && next !== decade;
    decade = next;
    const shown =
      opens && index - labelled >= room && index <= films.length - room;
    if (shown) labelled = index;
    return {
      decade: shown ? `${next}s` : null,
      film,
      height: Math.max(MIN_BAR, Math.sqrt(film.impact / peak)),
    };
  });

  const best = bars.reduce(
    (top, bar, index) =>
      bar.film.impact > bars[top]!.film.impact ? index : top,
    0,
  );
  return { bars, best };
}

export function PersonStrip({ films }: { films: readonly PersonFilm[] }) {
  const { known, watched } = useSeen();
  const { bars, best } = layout(films);
  const [active, setActive] = useState<number | null>(null);

  if (bars.length === 0) return null;

  const lit = active ?? best;
  const film = bars[lit]!.film;
  const row = cn(
    "flex w-full justify-between",
    bars.length > DENSE_FILMS ? "gap-px" : "gap-0.75",
  );
  const column = "flex min-w-0 max-w-4 flex-1 flex-col justify-end";

  return (
    <PersonSection
      className={cn(PERSON_HERO.strip, "flex flex-col gap-5")}
      cue="strip"
    >
      <PersonPart
        className="flex min-h-12 flex-col items-center justify-end gap-2 text-center"
        name="readout"
      >
        <span className={cn(TONE.label, "text-content-tertiary")}>
          {active === null
            ? "Best known"
            : `Film ${active + 1} of ${bars.length}`}
          {known && watched.has(film.id) ? (
            <span className="text-watched"> · Seen</span>
          ) : null}
        </span>
        <span className="max-w-full truncate text-callout font-medium text-content tabular-nums">
          {film.title}
          <span className="text-content-tertiary">
            {[film.year, film.detail]
              .filter(Boolean)
              .map((part) => ` · ${part}`)
              .join("")}
          </span>
        </span>
      </PersonPart>

      <PersonPart name="strip">
        <DockLink
          aria-label={`Open ${film.title}`}
          className="relative block cursor-pointer"
          {...cursorProps({ mode: "idle" })}
          href={movieHref(film.id)}
          onPointerLeave={() => setActive(null)}
        >
          <span
            className={cn(row, "h-28 sm:h-36")}
            style={{ "--n": bars.length } as CSSProperties}
          >
            {bars.map((bar, index) => (
              <span
                aria-hidden="true"
                className={column}
                key={bar.film.key}
                onPointerEnter={() => setActive(index)}
                style={{ "--i": index } as CSSProperties}
              >
                <span
                  className={cn(
                    "block w-full origin-bottom rounded-t-mark",
                    index === lit
                      ? "bg-content"
                      : known && watched.has(bar.film.id)
                        ? "bg-watched"
                        : "bg-content-quaternary",
                  )}
                  data-slot="bar"
                  style={{ height: `${bar.height * 100}%` }}
                />
              </span>
            ))}
          </span>
          <span
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-px origin-left bg-border-strong"
            data-slot="rule"
          />
        </DockLink>
      </PersonPart>

      <PersonPart className={cn(row, "h-4")} name="legend">
        {bars.map((bar) => (
          <span
            aria-hidden="true"
            className={cn(column, "relative")}
            key={bar.film.key}
          >
            {bar.decade ? (
              <span
                className={`absolute top-0 left-0 ${TONE.label} whitespace-nowrap text-content-tertiary tabular-nums`}
              >
                {bar.decade}
              </span>
            ) : null}
          </span>
        ))}
      </PersonPart>
    </PersonSection>
  );
}
