"use client";

import { backdrop, premiere } from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";

/** The parts and sections a title page is made of; the film and series stages add their own. */
export const DETAIL_PARTS = [
  "backdrop",
  "masthead",
  "kicker",
  "title",
  "logo",
  "meta",
  "score",
  "rule",
  "tagline",
  "overview",
  "action",
  "row",
  "label",
  "value",
  "episode",
  "airing",
  "prose",
  "header",
  "person",
  "cameo",
  "credit",
  "mark",
  "panel",
  "still",
  "control",
  "review",
  "star",
  "awards",
  "meter",
  "fold",
  "turn",
  "tile",
  "trace",
  "stamp",
] as const;

export const DETAIL_SECTIONS = [
  "view",
  "shelf",
  "cast",
  "slides",
  "row",
  "digest",
  "board",
  "reviews",
  "awards",
  "wall",
  "tiles",
] as const;

const DETAIL = defineStage({
  scope: "detail",
  /* Only the picture has motion of its own; the page's parts come in together. */
  motion: {
    parts: {
      backdrop: backdrop(premiere()),
    },
  },
  parts: DETAIL_PARTS,
  sections: DETAIL_SECTIONS,
});

export const DetailStageRoot = DETAIL.StageRoot;
export const DetailPart = DETAIL.Part;
export const detailPart = DETAIL.usePart;
export const DetailSection = DETAIL.Section;
export const DetailText = DETAIL.Text;
export const DetailHeader = DETAIL.Header;
export const DetailBloom = DETAIL.Bloom;
export const DetailExpose = DETAIL.Expose;
export const DetailCount = DETAIL.Count;
export const DetailSwap = DETAIL.Swap;
export const DetailDeck = DETAIL.Deck;
export const DetailWallStage = DETAIL.WallStage;
