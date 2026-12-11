"use client";

import type { ReactNode } from "react";
import type { Moves } from "@/motion/choreography/choreo";
import {
  OPENING,
  STAGGER,
  deal,
  draw,
  exit,
  pan,
  expose,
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

const COMPANY_STAGE = defineStage({
  scope: "company",
  opening: OPENING,
  inset: 0.05,
  glide: pan("smooth"),
  parts: [
    "backdrop",
    "logo",
    "name",
    "facts",
    "stat",
    "intro",
    "header",
    "slide",
    "film",
  ],
  sections: ["shelf", "catalogue"],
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
      logo: {
        enter: draw({ on: "load" }),
      },
      name: {
        enter: riseLines({ on: "load", delay: STAGGER * 4 }),
      },
      facts: {
        enter: settle({ on: "load", delay: STAGGER * 6 }),
      },
      stat: {
        enter: settle({ on: "load", delay: STAGGER * 7, stagger: STAGGER }),
      },
      intro: {
        enter: settle({ on: "load", delay: STAGGER * 7 }),
      },
      header: {
        enter: settle(),
        slots: {
          rule: { enter: draw() },
          actions: { enter: settle() },
        },
      },
      slide: { enter: deal() },
      film: {
        enter: deal({ stagger: STAGGER }),
      },
    },
    sections: {
      shelf: soft,
      catalogue: soft,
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
});

export const CompanyPart = COMPANY_STAGE.Part;
export const CompanySection = COMPANY_STAGE.Section;
export const CompanyHeader = COMPANY_STAGE.Header;

export function CompanyStage({ children }: { children: ReactNode }) {
  return (
    <COMPANY_STAGE.StageRoot lightLinger={0}>
      {children}
    </COMPANY_STAGE.StageRoot>
  );
}
