"use client";

import type { ReactNode } from "react";
import type { Choreography } from "@/motion/choreography/choreo";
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

/*
 * A person's page. The picture behind comes up low and slow: a room, not a
 * premiere. Everything else comes in together (`motion.ts`).
 */
const PERSON_MOTION: Choreography<PersonPartName> = {
  parts: {
    backdrop: {
      scroll: { to: { y: "13%" }, range: ["0px", "100vh"] },
      slots: {
        screen: {
          origin: "center 38%",
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: 0.84,
            ease: [0, 0, 1, 1],
          },
          scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
        },
        spill: {
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: 3.36,
            delay: 0.84,
            ease: [0.382, 0, 0.146, 1],
          },
        },
      },
    },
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
