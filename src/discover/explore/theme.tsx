"use client";

import type { ReactNode } from "react";
import { defineStage } from "@/motion/choreography/stage";

const EXPLORE_STAGE = defineStage({
  scope: "explore",
  parts: ["title", "intro", "filters", "count", "film"],
  sections: ["results"],
});

export const ExplorePart = EXPLORE_STAGE.Part;
export const ExploreSection = EXPLORE_STAGE.Section;

export function ExploreStage({ children }: { children: ReactNode }) {
  return (
    <EXPLORE_STAGE.StageRoot light={null}>{children}</EXPLORE_STAGE.StageRoot>
  );
}
