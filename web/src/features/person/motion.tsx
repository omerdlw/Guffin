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
  portrait: beat(-5),
  name: beat(-5) + beat(-6),
  life: beat(-3),
  along: beat(-3) + beat(-5),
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

const PERSON = defineStage({
  scope: "person",
  tempo: TEMPO,
  opening: OPENING,
  inset: 0.05,
  scroll: { period: beat(-1), gain: 1 },
  glide: { duration: beat(-1), ease: SWEEP },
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
      name: {
        enter: load({ opacity: 0, blur: 12 }, { delay: AT.name }),
      },
      portrait: {
        enter: load(
          { opacity: 0, blur: 12, scale: 1 - beat(-4) },
          { delay: AT.portrait, ease: DOLLY },
        ),
      },
      life: {
        enter: load({ opacity: 0, blur: 8 }, { delay: AT.life }),
      },
      link: {
        enter: load({ opacity: 0, blur: 8 }, { delay: AT.along }),
        hover: { y: -3, duration: beat(-3), ease: TOUCH },
        rest: { duration: beat(-2), ease: SETTLE },
        press,
      },
      stat: {
        enter: load(
          { opacity: 0, blur: 8 },
          { delay: AT.along, stagger: STAGGER.item, duration: beat(-2) },
        ),
      },
      header: {
        enter: rise(2),
        slots: {
          rule: {
            enter: rise(3, { delay: HEADING.rule.at }),
          },
          actions: {
            enter: rise(2, { delay: HEADING.actions.at }),
          },
        },
      },
      readout: { enter: rise(2) },
      strip: { enter: rise(2) },
      legend: { enter: rise(3) },
      role: { enter: rise(1) },
      prose: { enter: rise(2) },
      more: { enter: rise(3) },
      alias: { enter: rise(3) },
      slide: { enter: rise(1) },
      tally: { enter: rise(2) },
      awards: { enter: rise(1) },
      meter: { enter: rise(3) },
      laurel: { enter: rise(2) },
      fold: {
        follow: {
          of: ["grid-template-rows", "opacity"],
          duration: beat(-2),
          ease: SETTLE,
        },
      },
      turn: {
        follow: { of: ["transform"], duration: beat(-2), ease: SETTLE },
      },
      trace: {
        follow: {
          of: ["translate", "width", "height", "opacity"],
          duration: beat(-2),
          ease: SETTLE,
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
  return (
    <PERSON.StageRoot lightLinger={0}>
      <Room grain={false} />
      {children}
    </PERSON.StageRoot>
  );
}
