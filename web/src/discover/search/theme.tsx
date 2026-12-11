"use client";

import type { ReactNode } from "react";
import { cn } from "@/design";
import type { Enter, Moves } from "@/motion/choreography/choreo";
import { exit, settle, spring, STAGGER } from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";

/* Search answers at once: one short step up, no delay. */
const show = (more: Partial<Enter> = {}): Enter =>
  settle({ on: "load", ...spring("snappy"), ...more });

const press = { scale: 0.96, ...spring("touch") };

const button: Moves = {
  rest: { ...spring("smooth") },
  press,
};

const SEARCH = defineStage({
  scope: "search",
  motion: {
    parts: {
      drawer: {
        follow: {
          of: ["grid-template-rows", "opacity"],
          ...spring("smooth"),
        },
      },
      scopes: {
        follow: {
          of: ["translate", "scale"],
          ...spring("smooth"),
        },
      },
      label: {
        enter: show(),
      },
      count: {
        enter: show({ stagger: STAGGER }),
      },
      row: {
        enter: show({ stagger: STAGGER }),
        press: { scale: 0.98, ...spring("touch") },
        rest: { ...spring("touch") },
        slots: {
          thumb: { follow: { of: ["scale"], ...spring("touch") } },
        },
      },
      tile: {
        enter: show({ stagger: STAGGER }),
      },
      results: {
        follow: { of: ["opacity"], ...spring("touch") },
      },
      sheet: {
        follow: {
          of: ["transform", "width", "height", "opacity"],
          ...spring("touch"),
        },
      },
      footer: {
        enter: show({ stagger: STAGGER }),
      },
      note: {
        enter: show(),
      },
    },
    sections: {
      rows: {
        leave: { to: { opacity: 0, y: -5 }, ...exit("snappy") },
      },
    },
    kinds: {
      media: {
        press,
        rest: { ...spring("smooth") },
        slots: {
          image: {
            hover: { scale: 1.146, ...spring("smooth") },
            rest: { ...spring("smooth") },
          },
        },
      },
      button,
      segmented: {
        slots: {
          tab: {
            follow: { of: ["color"], ...spring("touch") },
            press,
          },
        },
      },
    },
  },
  parts: [
    "drawer",
    "scopes",
    "label",
    "count",
    "row",
    "tile",
    "results",
    "sheet",
    "footer",
    "note",
  ],
  sections: ["rows"],
});

const SearchRoot = SEARCH.SurfaceRoot;
export const SearchPart = SEARCH.Part;
export const SearchText = SEARCH.Text;
export const SearchSwap = SEARCH.Swap;
export const useSearchPart = SEARCH.usePart;
export const SearchStyle = SEARCH.Style;

export function SearchStage({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <SearchRoot>
      <div className={cn("ui-scene w-full", className)} data-cinematic="">
        {children}
      </div>
    </SearchRoot>
  );
}
