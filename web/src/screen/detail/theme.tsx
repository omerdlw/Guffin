"use client";

import { premiere } from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";

const DETAIL = defineStage({
  scope: "detail",
  /* Only the picture has motion of its own; the page's parts come in together. */
  motion: {
    parts: {
      backdrop: {
        scroll: { to: { y: "13%" }, range: ["0px", "100vh"] },
        slots: {
          screen: {
            origin: "center 38%",
            enter: premiere().screen,
            scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
          },
          spill: {
            enter: premiere().spill,
          },
        },
      },
    },
  },
  parts: [
    "backdrop",
    "letterbox",
    "masthead",
    "kicker",
    "title",
    "logo",
    "meta",
    "score",
    "rule",
    "tagline",
    "role",
    "overview",
    "more",
    "poster",
    "stat",
    "action",
    "proof",
    "resume",
    "row",
    "link",
    "label",
    "value",
    "line",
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
    "name",
    "slide",
    "control",
    "review",
    "star",
    "list",
    "awards",
    "meter",
    "laurel",
    "fold",
    "turn",
    "tile",
    "readout",
    "bar",
    "tick",
    "spine",
    "trace",
    "stamp",
    "entry",
  ],
  sections: [
    "view",
    "shelf",
    "cast",
    "casting",
    "slides",
    "row",
    "digest",
    "board",
    "reviews",
    "lists",
    "awards",
    "wall",
    "tiles",
    "career",
    "chart",
    "timeline",
    "year",
  ],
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
