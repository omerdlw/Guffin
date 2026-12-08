"use client";

import type { Moves } from "@/motion/choreography/choreo";
import {
  beat,
  DOLLY,
  FOCUS,
  HERO,
  LEAVE,
  load,
  OPENING,
  PRESS,
  fade,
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
  kicker: beat(-5),
  title: beat(-5),
  poster: beat(-5),
  rule: beat(-3),
  along: beat(-3) + beat(-5),
  tagline: beat(-2) + beat(-6),
  overview: beat(-2) + beat(-4),
  tags: HERO,
};

const press = { scale: 0.96, duration: beat(-3), ease: PRESS };

const HEADING = {
  rule: { at: beat(-6) },
  actions: { at: beat(-6) },
};

const soft: Moves = {
  enter: fade(1),
  leave: { to: { opacity: 0 }, duration: beat(-2), ease: SETTLE },
};

const DETAIL = defineStage({
  scope: "detail",
  tempo: TEMPO,
  opening: OPENING,
  inset: 0.05,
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
              { bright: 0.236, saturate: 0 },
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
      kicker: {
        enter: load({ opacity: 0, blur: 8 }, { delay: AT.kicker }),
      },
      title: {
        enter: load({ opacity: 0, blur: 12 }, { delay: AT.title }),
      },
      logo: {
        enter: load({ opacity: 0, blur: 12 }, { delay: AT.title }),
      },
      meta: {
        enter: load({ opacity: 0, blur: 8 }, { delay: AT.rule }),
      },
      score: {
        enter: load(
          { opacity: 0, blur: 8 },
          { delay: AT.along, stagger: STAGGER.item, duration: beat(-2) },
        ),
      },
      poster: {
        enter: load({ opacity: 0, blur: 12 }, { delay: AT.poster }),
      },
      rule: {
        enter: load({ opacity: 0, blur: 6 }, { delay: AT.rule }),
      },
      role: {
        enter: load({ opacity: 0, blur: 8 }, { delay: AT.along }),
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
      tagline: {
        enter: load({ opacity: 0, blur: 10 }, { delay: AT.tagline }),
      },
      overview: {
        enter: load({ opacity: 0, blur: 10 }, { delay: AT.overview }),
      },
      more: {
        enter: load({ opacity: 0, blur: 8 }, { delay: AT.tags }),
      },
      action: {
        enter: fade(2),
      },
      resume: {
        enter: fade(2),
        slots: {
          rule: {
            enter: fade(3),
          },
        },
      },
      proof: {
        enter: fade(2),
      },
      row: {
        enter: fade(2),
      },
      label: {
        enter: fade(3),
      },
      value: {
        enter: fade(2),
      },
      line: {
        enter: fade(3),
      },
      header: {
        enter: fade(2),
        slots: {
          rule: {
            enter: fade(3, { delay: HEADING.rule.at }),
          },
          actions: {
            enter: fade(2, { delay: HEADING.actions.at }),
          },
        },
      },
      control: {
        enter: fade(2),
      },
      person: {
        enter: fade(1),
        follow: { of: ["flex-grow"], duration: beat(-1), ease: SETTLE },
        slots: {
          picture: {
            follow: { of: ["scale"], duration: beat(0), ease: SETTLE },
          },
          shade: {
            follow: { of: ["opacity"], duration: beat(-1), ease: SETTLE },
          },
          caption: {
            follow: { of: ["translate"], duration: beat(-2), ease: SETTLE },
            hover: {
              y: 0,
              duration: beat(-1),
              ease: SETTLE,
              delay: beat(-3),
            },
          },
          spine: {
            follow: {
              of: ["translate"],
              duration: beat(-1),
              ease: SETTLE,
              delay: beat(-3),
            },
            hover: { y: "-100%", duration: beat(-2), ease: SETTLE },
          },
          folder: {
            follow: {
              of: ["width", "height", "translate", "visibility"],
              duration: beat(-1),
              ease: SETTLE,
            },
          },
          leaf: {
            hover: {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: beat(-1),
              ease: SPRING,
              delay: beat(-4),
              stagger: STAGGER.word,
            },
            rest: { duration: beat(-3), ease: LEAVE },
          },
        },
      },
      cameo: {
        enter: fade(2),
        hover: { y: -2, duration: beat(-3), ease: TOUCH },
        rest: { duration: beat(-2), ease: SETTLE },
      },
      credit: {
        enter: fade(2),
      },
      slide: {
        enter: fade(1),
      },
      review: {
        enter: fade(1),
      },
      star: {
        enter: fade(3),
      },
      list: {
        rest: { duration: beat(-1), ease: SETTLE },
        press,
        enter: fade(1),
      },
      awards: {
        enter: fade(1),
      },
      meter: {
        enter: fade(3),
      },
      laurel: {
        enter: fade(2),
      },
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
      tile: {
        enter: fade(1),
      },
      readout: {
        enter: fade(2),
      },
      tick: {
        enter: fade(3),
      },
      bar: {
        enter: fade(3),
      },
      spine: {
        enter: fade(3),
      },
      trace: {
        follow: {
          of: ["translate", "width", "height", "opacity"],
          duration: beat(-2),
          ease: SETTLE,
        },
      },
      stamp: {
        enter: fade(2),
      },
      entry: {
        enter: fade(2),
      },
    },
    sections: {
      view: {
        enter: fade(1),
        leave: {
          to: { opacity: 0 },
          duration: beat(-2),
          ease: SETTLE,
        },
      },
      shelf: soft,
      cast: soft,
      slides: soft,
      row: soft,
      reviews: soft,
      board: soft,
      lists: soft,
      awards: soft,
      tiles: soft,
      chart: soft,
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
        enter: fade(3, { along: "section", delay: beat(-3) }),
        hover: { opacity: 1, duration: beat(-3), ease: TOUCH },
        rest: { duration: beat(-2), ease: SETTLE },
        press,
      },
    },
  },
  parts: [
    "backdrop",
    "kicker",
    "title",
    "logo",
    "meta",
    "score",
    "rule",
    "tagline",
    "role",
    "overview",
    "more",
    "poster",
    "stat",
    "action",
    "proof",
    "resume",
    "row",
    "link",
    "label",
    "value",
    "line",
    "header",
    "person",
    "cameo",
    "credit",
    "name",
    "slide",
    "control",
    "review",
    "star",
    "list",
    "awards",
    "meter",
    "laurel",
    "fold",
    "turn",
    "tile",
    "readout",
    "bar",
    "tick",
    "spine",
    "trace",
    "stamp",
    "entry",
  ],
  sections: [
    "view",
    "shelf",
    "cast",
    "casting",
    "slides",
    "row",
    "digest",
    "board",
    "reviews",
    "lists",
    "awards",
    "wall",
    "tiles",
    "career",
    "chart",
    "timeline",
    "year",
  ],
});

export const DetailStageRoot = DETAIL.StageRoot;
export const DetailPart = DETAIL.Part;
export const detailPart = DETAIL.usePart;
export const DetailSection = DETAIL.Section;
export const DetailText = DETAIL.Text;
export const DetailHeader = DETAIL.Header;
export const DetailBloom = DETAIL.Bloom;
export const DetailExpose = DETAIL.Expose;
export const DetailCount = DETAIL.Count;
export const DetailSwap = DETAIL.Swap;
export const DetailDeck = DETAIL.Deck;
export const DetailWallStage = DETAIL.WallStage;
