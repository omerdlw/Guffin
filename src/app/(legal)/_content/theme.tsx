"use client";

import { defineStage } from "@/motion/choreography/stage";

/* A legal page is read, not staged: its roles are named and stay still. */
export const LEGAL = defineStage({
  scope: "legal",
  parts: [
    "eyebrow",
    "title",
    "intro",
    "links",
    "rule",
    "index",
    "heading",
    "prose",
  ],
  sections: ["block"],
});
