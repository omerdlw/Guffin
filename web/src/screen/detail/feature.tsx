"use client";

import type { Choreography } from "@/motion/choreography/choreo";
import { exit, spring } from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";

const PARTS = [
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
  "film",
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
  "season",
] as const;

const SECTIONS = [
  "view",
  "shelf",
  "cast",
  "casting",
  "slides",
  "row",
  "saga",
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
] as const;

type FeaturePart = (typeof PARTS)[number];
type FeatureMotion = Choreography<FeaturePart>;

/*
 * The film's page. The picture comes up out of the dark and its light spills
 * after it; everything else comes in together (`motion.ts`).
 */
const FEATURE_MOTION: FeatureMotion = {
  parts: {
    /* The cast: a card widens under the hand and shows its poster shelf. */
    person: {
      follow: { of: ["flex-grow"], ...spring("smooth") },
      slots: {
        picture: { follow: { of: ["scale"], ...spring("smooth") } },
        shade: { follow: { of: ["opacity"], ...spring("smooth") } },
        caption: {
          follow: { of: ["translate"], ...spring("touch") },
          hover: { y: 0, ...spring("smooth"), delay: 0.12 },
        },
        spine: {
          follow: { of: ["translate"], ...spring("smooth"), delay: 0.12 },
          hover: { y: "-100%", ...spring("touch") },
        },
        folder: {
          follow: {
            of: ["width", "height", "translate", "visibility"],
            ...spring("smooth"),
          },
        },
        leaf: {
          hover: { opacity: 1, y: 0, scale: 1, ...spring("smooth"), delay: 0.12 },
          rest: { ...exit("snappy") },
        },
      },
    },
    cameo: {
      hover: { y: -2, ...spring("touch") },
      rest: { ...spring("touch") },
    },
    backdrop: {
      scroll: { to: { y: "13%" }, range: ["0px", "100vh"] },
      slots: {
        screen: {
          origin: "center 38%",
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: 1.618,
            ease: [0.382, 0, 0.146, 1],
          },
          scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
        },
        spill: {
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: 4.236,
            delay: 1,
            ease: [0.382, 0, 0.146, 1],
          },
        },
      },
    },
  },
};

/** The poster the hand chose flies into the dock: across first, down after. */
const HANDOFF = {
  duration: 1,
  ease: [0.4, 0, 0.12, 1],
  arc: [0.6, 0, 0.2, 1],
} as const;

const FEATURE = defineStage({
  scope: "feature",
  handoff: HANDOFF,
  motion: FEATURE_MOTION,
  parts: PARTS,
  sections: SECTIONS,
});

/* A series' page is the same page. */
const SERIAL = defineStage({
  scope: "serial",
  handoff: HANDOFF,
  motion: FEATURE_MOTION,
  parts: PARTS,
  sections: SECTIONS,
});

export const FeatureStageRoot = FEATURE.StageRoot;
export const FeatureSection = FEATURE.Section;
export const SerialStageRoot = SERIAL.StageRoot;
