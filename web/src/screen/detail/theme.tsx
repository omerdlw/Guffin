"use client";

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

const DETAIL = defineStage({
  scope: "detail",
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
      kicker: {
        enter: settle({ on: "load", delay: 0 }),
      },
      title: {
        enter: riseLines({ on: "load", delay: STAGGER * 2 }),
      },
      logo: {
        enter: riseLines({ on: "load", delay: STAGGER * 2 }),
      },
      meta: {
        enter: settle({ on: "load", delay: STAGGER * 4 }),
      },
      score: {
        enter: settle({ on: "load", delay: STAGGER * 5, stagger: STAGGER }),
      },
      poster: {
        enter: land({ on: "load", delay: STAGGER * 3 }),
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
        enter: settle({ on: "load", delay: STAGGER * 4 }),
      },
      overview: {
        enter: settle({ on: "load", delay: STAGGER * 5 }),
      },
      more: {
        enter: settle({ on: "load", delay: STAGGER * 5 }),
      },
      action: {
        enter: settle(),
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
        enter: settle(),
      },
      row: {
        enter: settle(),
      },
      label: {
        enter: settle(),
      },
      value: {
        enter: settle(),
      },
      line: {
        enter: settle(),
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
      control: {
        enter: settle(),
      },
      person: {
        enter: deal(),
        follow: { of: ["flex-grow"], ...spring("smooth") },
        slots: {
          picture: {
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
        enter: deal(),
        hover: { y: -2, ...spring("touch") },
        rest: { ...spring("touch") },
      },
      credit: {
        enter: settle(),
      },
      slide: {
        enter: deal(),
      },
      review: {
        enter: deal(),
      },
      star: {
        enter: draw(),
      },
      list: {
        rest: { ...spring("smooth") },
        press,
        enter: deal(),
      },
      awards: {
        enter: deal(),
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
        enter: settle(),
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
