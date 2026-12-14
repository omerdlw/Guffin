"use client";

import type { Moves } from "@/motion/choreography/choreo";
import {
  BEAT,
  OPENING,
  STAGGER,
  TITLES,
  aperture,
  deal,
  draw,
  emerge,
  exit,
  fan,
  flick,
  focus,
  gather,
  land,
  letters,
  lines,
  pan,
  premiere,
  rack,
  recede,
  settle,
  spring,
  tally,
  unfold,
  unveil,
  words,
} from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";

const press = { scale: 0.96, ...spring("touch") };

/* The opening plays on the title sequence's timeline. */
const AT = TITLES;

/** How long a page waits that has a list right under its title. */
export const BOARD_OPENING = 0.95;

/** A section's own pieces make its entrance; the section only leaves. */
const held: Moves = {
  leave: { to: { opacity: 0 }, ...exit("snappy") },
};

const soft: Moves = {
  enter: settle(),
  leave: { to: { opacity: 0 }, ...exit("snappy") },
};

const DETAIL = defineStage({
  scope: "detail",
  opening: OPENING,
  inset: 0.2,
  tempo: 0.12,
  patience: 0.85,
  glide: pan("smooth"),
  motion: {
    parts: {
      backdrop: {
        scroll: { to: { y: "13%" }, range: ["0px", "100vh"] },
        slots: {
          screen: {
            origin: "center 38%",
            enter: premiere().screen,
            scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
          },
          spill: {
            enter: premiere().spill,
          },
        },
      },
      kicker: {
        enter: focus({ on: "load", delay: AT.kicker }),
      },
      title: {
        text: letters({ delay: AT.title }),
      },
      logo: {
        enter: emerge({ delay: AT.title }),
      },
      meta: {
        enter: focus({ on: "load", delay: AT.facts, stagger: BEAT }),
      },
      score: {
        enter: focus({ on: "load", delay: AT.ratings, stagger: BEAT }),
        slots: {
          reel: {
            enter: tally({ on: "load", delay: AT.ratings, stagger: BEAT }),
          },
        },
      },
      poster: {
        enter: land({ on: "load", delay: AT.title }),
      },
      rule: {
        enter: draw(),
      },
      role: {
        enter: settle({ on: "load", delay: STAGGER * 5 }),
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
      tagline: {
        text: words({ on: "load", delay: AT.tagline }),
      },
      overview: {
        enter: unveil(),
      },
      more: {
        enter: settle({ on: "load", delay: STAGGER * 5 }),
      },
      action: {
        slots: {
          // the frame is there at once, at its full width, and what it says
          // racks into focus inside; quicker than the billing
          control: {
            enter: settle({
              on: "load",
              from: { opacity: 0, scale: 0.94 },
              delay: AT.actions,
              stagger: STAGGER,
              cover: 0.3,
            }),
          },
          face: {
            enter: rack({
              on: "load",
              delay: AT.actions + STAGGER * 2,
              stagger: STAGGER,
            }),
          },
        },
      },
      resume: {
        enter: settle(),
        slots: {
          rule: {
            enter: draw(),
          },
        },
      },
      proof: {
        enter: focus({ on: "load", delay: AT.friends }),
        slots: {
          avatar: {
            enter: gather({ on: "load", delay: AT.friends, stagger: BEAT }),
          },
        },
      },
      row: {
        enter: settle(),
      },
      label: {
        enter: focus(),
      },
      value: {
        enter: focus({ delay: BEAT * 2 }),
        slots: {
          reel: {
            enter: tally({ delay: BEAT * 2 }),
          },
        },
      },
      line: {
        enter: settle(),
      },
      // a season's episodes: each has its own small title card
      episode: {
        text: {
          ...letters({ on: "view", duration: 0.9, cover: 0.45 }),
          budget: 0.3,
        },
      },
      airing: {
        enter: focus({ delay: BEAT * 2, duration: 0.8 }),
      },
      prose: {
        enter: unveil({ duration: 1.1 }),
      },
      header: {
        text: { ...lines(), stagger: BEAT },
        slots: {
          rule: {
            enter: draw({ delay: BEAT * 2, ...spring("heavy") }),
          },
          actions: {
            enter: settle({ delay: BEAT * 4 }),
          },
        },
      },
      control: {
        enter: settle({
          from: { opacity: 0, scale: 0.94 },
          duration: 0.6,
          cover: 0.3,
        }),
      },
      person: {
        enter: unfold(),
        follow: { of: ["flex-grow"], ...spring("smooth") },
        slots: {
          picture: {
            enter: recede(),
            follow: { of: ["scale"], ...spring("smooth") },
          },
          shade: {
            follow: { of: ["opacity"], ...spring("smooth") },
          },
          caption: {
            follow: { of: ["translate"], ...spring("touch") },
            hover: {
              y: 0,
              ...spring("smooth"),
              delay: STAGGER * 3,
            },
          },
          spine: {
            follow: {
              of: ["translate"],
              ...spring("smooth"),
              delay: STAGGER * 3,
            },
            hover: { y: "-100%", ...spring("touch") },
          },
          folder: {
            follow: {
              of: ["width", "height", "translate", "visibility"],
              ...spring("smooth"),
            },
          },
          leaf: {
            hover: {
              opacity: 1,
              y: 0,
              scale: 1,
              ...spring("smooth"),
              delay: STAGGER * 3,
              stagger: STAGGER,
            },
            rest: { ...exit("snappy") },
          },
        },
      },
      cameo: {
        enter: focus(),
        hover: { y: -2, ...spring("touch") },
        rest: { ...spring("touch") },
      },
      credit: {
        enter: focus({ delay: BEAT * 6 }),
      },
      mark: {
        enter: flick(),
      },
      panel: {
        enter: aperture(),
      },
      slide: {
        enter: deal(),
      },
      still: {
        enter: aperture(),
        slots: {
          image: {
            enter: recede(),
          },
        },
      },
      review: {
        enter: unveil({ duration: 1.1 }),
        slots: {
          avatar: {
            enter: gather(),
          },
        },
      },
      star: {
        enter: draw({ delay: BEAT * 2 }),
      },
      list: {
        rest: { ...spring("smooth") },
        press,
        enter: settle(),
        slots: {
          poster: {
            enter: fan({ delay: BEAT }),
          },
        },
      },
      awards: {
        enter: settle(),
      },
      meter: {
        enter: draw(),
      },
      laurel: {
        enter: settle(),
      },
      fold: {
        follow: {
          of: ["grid-template-rows", "opacity"],
          ...spring("touch"),
        },
      },
      turn: {
        follow: { of: ["transform"], ...spring("touch") },
      },
      tile: {
        enter: deal(),
      },
      readout: {
        enter: settle(),
      },
      tick: {
        enter: settle(),
      },
      bar: {
        enter: draw(),
      },
      spine: {
        enter: settle(),
      },
      trace: {
        follow: {
          of: ["translate", "width", "height", "opacity"],
          ...spring("touch"),
        },
      },
      stamp: {
        enter: settle({
          from: { opacity: 0, scale: 0.94 },
          duration: 0.6,
          delay: BEAT * 6,
          cover: 0.3,
        }),
      },
      entry: {
        enter: settle(),
      },
    },
    sections: {
      view: {
        enter: settle(),
        leave: {
          to: { opacity: 0 },
          ...exit("snappy"),
        },
      },
      shelf: held,
      cast: held,
      slides: held,
      row: held,
      reviews: held,
      board: held,
      lists: held,
      awards: held,
      tiles: held,
      chart: soft,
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
        enter: settle({ along: "section", duration: 0.6, delay: BEAT * 8 }),
        hover: { opacity: 1, ...spring("touch") },
        rest: { ...spring("touch") },
        press,
      },
    },
  },
  parts: [
    "backdrop",
    "letterbox",
    "masthead",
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
    "episode",
    "airing",
    "prose",
    "header",
    "person",
    "cameo",
    "credit",
    "mark",
    "panel",
    "still",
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
