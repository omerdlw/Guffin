"use client";

import type { Choreography } from "@/motion/choreography/choreo";
import { backdrop, premiere } from "@/motion/choreography/pace";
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

/* A member's page: only the picture behind it moves (chapter 6.5). */
const ACCOUNT_MOTION: Choreography<AccountPartName> = {
  parts: {
    backdrop: backdrop(premiere()),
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
