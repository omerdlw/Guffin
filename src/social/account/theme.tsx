"use client";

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
  "entry",
  "heading",
  "bar",
  "slide",
] as const;

const SECTIONS = [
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

const ACCOUNT = defineStage({
  scope: "account",
  parts: PARTS,
  sections: SECTIONS,
});

export const AccountStageRoot = ACCOUNT.SurfaceRoot;
export const AccountPart = ACCOUNT.Part;
export const AccountText = ACCOUNT.Text;
export const AccountHeader = ACCOUNT.Header;
