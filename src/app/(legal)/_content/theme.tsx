"use client";

import { defineStage } from "@/motion/choreography/stage";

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
