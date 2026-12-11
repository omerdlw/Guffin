"use client";

import type { ReactNode } from "react";
import type { Moves } from "@/motion/choreography/choreo";
import {
  OPENING,
  STAGGER,
  deal,
  draw,
  exit,
  expose,
  land,
  pan,
  riseLines,
  settle,
  spring,
} from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";

const press = { scale: 0.96, ...spring("touch") };

const soft: Moves = {
  enter: settle(),
  leave: { to: { opacity: 0 }, ...exit("snappy") },
};

const PERSON = defineStage({
  scope: "person",
  opening: OPENING,
  inset: 0.05,
  glide: pan("smooth"),
  motion: {
    parts: {
      backdrop: {
        scroll: { to: { y: "13%" }, range: ["0px", "100vh"] },
        slots: {
          screen: {
            origin: "center 38%",
            enter: expose().screen,
            scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
          },
          picture: {
            enter: expose().picture,
          },
        },
      },
      name: {
        enter: riseLines({ on: "load", delay: STAGGER * 2 }),
      },
      portrait: {
        enter: land({ on: "load" }),
      },
      life: {
        enter: settle({ on: "load", delay: STAGGER * 4 }),
      },
      link: {
        enter: settle({ on: "load", delay: STAGGER * 5 }),
        hover: { y: -3, ...spring("touch") },
        rest: { ...spring("touch") },
        press,
      },
      stat: {
        enter: settle({ on: "load", delay: STAGGER * 5, stagger: STAGGER }),
      },
      header: {
        enter: settle(),
        slots: {
          rule: {
            enter: draw(),
          },
          actions: {
            enter: settle(),
          },
        },
      },
      readout: { enter: settle() },
      strip: { enter: settle() },
      legend: { enter: settle() },
      role: { enter: deal() },
      prose: { enter: settle() },
      more: { enter: settle() },
      alias: { enter: settle() },
      slide: { enter: deal() },
      tally: { enter: settle() },
      awards: { enter: deal() },
      meter: { enter: draw() },
      laurel: { enter: settle() },
      fold: {
        follow: {
          of: ["grid-template-rows", "opacity"],
          ...spring("touch"),
        },
      },
      turn: {
        follow: { of: ["transform"], ...spring("touch") },
      },
      trace: {
        follow: {
          of: ["translate", "width", "height", "opacity"],
          ...spring("touch"),
        },
      },
    },
    sections: {
      strip: soft,
      signature: soft,
      biography: soft,
      chapter: soft,
      honours: soft,
      sheet: soft,
    },
    kinds: {
      media: {
        press,
        rest: { ...spring("touch") },
        slots: {
          image: {
            hover: { scale: 1.055, ...spring("smooth") },
            rest: { ...spring("smooth") },
          },
        },
      },
      button: {
        hover: { y: -2, ...spring("touch") },
        rest: { ...spring("touch") },
        press,
      },
      segmented: {
        slots: {
          tab: {
            follow: { of: ["color"], ...spring("touch") },
            press,
          },
        },
      },
      arrow: {
        enter: settle({ along: "section" }),
        hover: { opacity: 1, ...spring("touch") },
        rest: { ...spring("touch") },
        press,
      },
    },
  },
  parts: [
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
    "tally",
    "awards",
    "meter",
    "laurel",
    "fold",
    "turn",
    "trace",
  ],
  sections: ["strip", "signature", "biography", "chapter", "honours", "sheet"],
});

export const PersonPart = PERSON.Part;
export const PersonSection = PERSON.Section;
export const PersonHeader = PERSON.Header;

export function PersonStage({ children }: { children: ReactNode }) {
  return <PERSON.StageRoot lightLinger={0}>{children}</PERSON.StageRoot>;
}
