"use client";

import { createContext, type ReactNode, use, useEffect, useState } from "react";
import type { AmbientPalette } from "@omerdlw/base-framework/ambient";
import type { Choreography } from "@/motion/choreography/choreo";
import { backdrop, premiere } from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";
import { ambientImage } from "./model";
import { Grain } from "@/motion/effects/grain";
import { Z_INDEX } from "@/design/tokens";

export const REEL_HOLD = 10;

export const REEL_OPENING = 3;

export const REEL_DRIFT = {
  duration: 32,
  ease: "cubic-bezier(0.45, 0, 0.55, 1)",
} as const;

const PARTS = [
  "backdrop",
  "iris",
  "eyebrow",
  "headline",
  "logo",
  "meta",
  "copy",
  "actions",
  "billing",
  "pick",
  "stripLine",
  "greet",
  "cutEyebrow",
  "cutTitle",
  "cutLogo",
  "cutMeta",
  "cutCopy",
  "cutActions",
  "heart",
  "number",
  "title",
  "marquee",
  "rule",
  "seam",
  "header",
  "blurb",
  "slide",
  "projection",
  "entry",
  "card",
  "crown",
  "rank",
  "figure",
  "cover",
  "lead",
  "byline",
  "review",
  "list",
  "member",
  "tag",
  "finale",
  "pitch",
  "cta",
  "slice",
  "fan",
] as const;

const SECTIONS = [
  "opening",
  "feature",
  "manifesto",
  "row",
  "screen",
  "watch",
  "slides",
  "slidesNext",
  "slidesBack",
  "canon",
  "reviews",
  "community",
  "join",
] as const;

type HomePartName = (typeof PARTS)[number];
type HomeMotion = Choreography<HomePartName>;

const HOME_MOTION: HomeMotion = {
  parts: {
    backdrop: backdrop(premiere(), { fade: 0.236 }),
    iris: {
      scroll: { to: { opacity: 1 }, range: ["8vh", "92vh"] },
    },
  },
};

const HOME = defineStage({
  scope: "home",
  motion: HOME_MOTION,
  parts: PARTS,
  sections: SECTIONS,
});

const HomeStageRoot = HOME.StageRoot;
export const HomePart = HOME.Part;
export const HomeSection = HOME.Section;
export const HomeText = HOME.Text;
export const HomeCount = HOME.Count;
export const HomeSwap = HOME.Swap;

const HomeLight = createContext<(backdrop: string | null) => void>(() => {});

export function useHomeLight(backdrop: string | null) {
  const set = use(HomeLight);
  useEffect(() => set(backdrop), [backdrop, set]);
}

export function HomeStage({
  backdrop,
  children,
  palette = null,
}: {
  backdrop: string | null;
  children: ReactNode;
  palette?: AmbientPalette | null;
}) {
  const [lit, setLit] = useState(backdrop);
  return (
    <HomeStageRoot light={ambientImage(lit)} lightPalette={palette}>
      <HomeLight value={setLit}>
        <Grain dose="projection" layer={Z_INDEX.GRAIN} />
        {children}
      </HomeLight>
    </HomeStageRoot>
  );
}
