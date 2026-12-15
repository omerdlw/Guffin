"use client";

import type { Choreography } from "@/motion/choreography/choreo";
import { defineStage } from "@/motion/choreography/stage";

const PARTS = [
  "avatar",
  "name",
  "line",
  "bio",
  "section",
  "review",
  "star",
  "list",
  "tile",
  "header",
  "filters",
  "favorite",
  "stat",
  "week",
  "row",
  "calendar",
  "spread",
  "tabs",
  "backdrop",
  "entry",
  "heading",
  "bar",
  "slide",
] as const;

const SECTIONS = [
  "stats",
  "activity",
  "favorites",
  "recent",
  "watchlist",
  "reviews",
  "lists",
  "diary",
  "watched",
  "likes",
  "series",
  "comments",
  "list",
  "ratings",
] as const;

type AccountPartName = (typeof PARTS)[number];

/*
 * A member's page: a working page. The picture behind comes up quickly;
 * everything else comes in together (`motion.ts`).
 */
const ACCOUNT_MOTION: Choreography<AccountPartName> = {
  parts: {
    backdrop: {
      scroll: { to: { y: "13%" }, range: ["0px", "100vh"] },
      slots: {
        screen: {
          origin: "center 38%",
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: 0.64,
            ease: [0, 0, 1, 1],
          },
          scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
        },
        spill: {
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: 1.28,
            delay: 0.64,
            ease: [0.382, 0, 0.146, 1],
          },
        },
      },
    },
  },
};

const ACCOUNT = defineStage({
  scope: "account",
  motion: ACCOUNT_MOTION,
  parts: PARTS,
  sections: SECTIONS,
});

export const AccountStageRoot = ACCOUNT.StageRoot;
export const AccountPart = ACCOUNT.Part;
export const AccountText = ACCOUNT.Text;
export const AccountHeader = ACCOUNT.Header;
