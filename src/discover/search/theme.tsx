"use client";

import type { ReactNode } from "react";
import { spring } from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";
import { cn } from "@/design/tokens";

const SEARCH = defineStage({
  scope: "search",
  motion: {
    parts: {
      /*
       * The drawer's rows open at once: the dock grows to fit what it holds,
       * on its own spring. Rows that grew as well gave the dock a new size to
       * reach every frame, a frame late, and it stuttered after them.
       */
      drawer: {
        follow: { of: ["opacity"], ...spring("smooth") },
      },
      scopes: {
        follow: {
          of: ["translate", "scale"],
          ...spring("smooth"),
        },
      },
      row: {
        press: { scale: 0.98, ...spring("touch") },
        rest: { ...spring("touch") },
        slots: {
          thumb: { follow: { of: ["scale"], ...spring("touch") } },
        },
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
