"use client";

import type { ReactNode } from "react";
import type { Choreography } from "@/motion/choreography/choreo";
import { backdrop, premiere } from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";
import { Grain } from "@/motion/effects/grain";
import { Z_INDEX } from "@/design/tokens";

const PARTS = [
  "backdrop",
  "portrait",
  "name",
  "life",
  "link",
  "stat",
  "header",
  "strip",
  "readout",
  "legend",
  "role",
  "prose",
  "more",
  "alias",
  "slide",
  "tile",
  "print",
  "tally",
  "awards",
  "meter",
  "laurel",
  "fold",
  "turn",
  "trace",
] as const;

const SECTIONS = [
  "strip",
  "signature",
  "biography",
  "chapter",
  "honours",
  "sheet",
] as const;

type PersonPartName = (typeof PARTS)[number];

/* A person's page: only the picture behind it moves (chapter 6.5). */
const PERSON_MOTION: Choreography<PersonPartName> = {
  parts: {
    backdrop: backdrop(premiere()),
  },
};

const PERSON = defineStage({
  scope: "person",
  // the face the hand chose, held up round, is set down in the dock gently
  handoff: { duration: 1.26, ease: [0.32, 0, 0.1, 1], arc: [0.7, 0, 0.24, 1] },
  motion: PERSON_MOTION,
  parts: PARTS,
  sections: SECTIONS,
});

export const PersonPart = PERSON.Part;
export const PersonSection = PERSON.Section;
export const PersonHeader = PERSON.Header;
export const PersonText = PERSON.Text;

export function PersonStage({ children }: { children: ReactNode }) {
  return (
    <PERSON.StageRoot lightLinger={0}>
      {children}
      <Grain dose="fine" layer={Z_INDEX.GRAIN} />
    </PERSON.StageRoot>
  );
}
