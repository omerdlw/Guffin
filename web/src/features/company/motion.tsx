"use client";

import type { ReactNode } from "react";
import { Room } from "@/ui";
import type { Moves } from "@/motion/choreography/choreo";
import {
  beat,
  DOLLY,
  FOCUS,
  load,
  OPENING,
  PRESS,
  rise,
  SETTLE,
  SPRING,
  STAGGER,
  SWEEP,
  TEMPO,
  TOUCH,
} from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";

const AT = {
  picture: 0,
  logo: beat(-5),
  name: beat(-5) + beat(-6),
  facts: beat(-3),
  along: beat(-3) + beat(-5),
  intro: beat(-2) + beat(-4),
};

const press = { scale: 0.96, duration: beat(-3), ease: PRESS };

const HEADING = {
  rule: { at: beat(-6) },
  actions: { at: beat(-6) },
};

const soft: Moves = {
  enter: rise(1),
  leave: { to: { opacity: 0, blur: 8 }, duration: beat(-2), ease: SETTLE },
};

const COMPANY_STAGE = defineStage({
  scope: "company",
  tempo: TEMPO,
  opening: OPENING,
  inset: 0.05,
  scroll: { period: beat(-1), gain: 1 },
  glide: { duration: beat(-1), ease: SWEEP },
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
            enter: load(
              { opacity: 0, scale: 1.236 },
              {
                on: "ready",
                delay: AT.picture,
                duration: beat(0) + beat(-2),
                ease: DOLLY,
              },
            ),
            scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
          },
          picture: {
            enter: load(
              { blur: 34, bright: 0.236, saturate: 0 },
              {
                on: "ready",
                delay: AT.picture,
                duration: beat(0),
                ease: FOCUS,
              },
            ),
          },
        },
      },
      logo: {
        enter: load(
          { opacity: 0, blur: 12, scale: 1 - beat(-4) },
          { delay: AT.logo, ease: DOLLY },
        ),
      },
      name: {
        enter: load({ opacity: 0, blur: 12 }, { delay: AT.name }),
      },
      facts: {
        enter: load({ opacity: 0, blur: 8 }, { delay: AT.facts }),
      },
      stat: {
        enter: load(
          { opacity: 0, blur: 8 },
          { delay: AT.along, stagger: STAGGER.item, duration: beat(-2) },
        ),
      },
      intro: {
        enter: load({ opacity: 0, blur: 10 }, { delay: AT.intro }),
      },
      header: {
        enter: rise(2),
        slots: {
          rule: { enter: rise(3, { delay: HEADING.rule.at }) },
          actions: { enter: rise(2, { delay: HEADING.actions.at }) },
        },
      },
      slide: { enter: rise(1) },
      film: {
        enter: rise(1, { stagger: STAGGER.item }),
      },
    },
    sections: {
      shelf: soft,
      catalogue: soft,
    },
    kinds: {
      media: {
        press,
        rest: { duration: beat(-2), ease: SETTLE },
        slots: {
          image: {
            hover: { scale: 1.055, duration: beat(-1), ease: SETTLE },
            rest: { duration: beat(-1), ease: SETTLE },
          },
        },
      },
      button: {
        hover: { y: -2, duration: beat(-3), ease: SPRING },
        rest: { duration: beat(-2), ease: SETTLE },
        press,
      },
      segmented: {
        slots: {
          tab: {
            follow: { of: ["color"], duration: beat(-2), ease: SWEEP },
            press,
          },
        },
      },
      arrow: {
        enter: rise(3, { along: "section", delay: beat(-3) }),
        hover: { opacity: 1, duration: beat(-3), ease: TOUCH },
        rest: { duration: beat(-2), ease: SETTLE },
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
      <Room grain={false} />
      {children}
    </COMPANY_STAGE.StageRoot>
  );
}
