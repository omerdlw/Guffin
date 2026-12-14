"use client";

import { createContext, type ReactNode, use, useMemo, useState } from "react";
import type { AmbientPalette } from "@omerdlw/base-framework/ambient";
import { beats } from "@/motion/choreography/beat";
import type { Choreography, Moves } from "@/motion/choreography/choreo";
import { exit, pan, spring } from "@/motion/choreography/pace";
import {
  CURVES,
  bloom,
  dark,
  deal,
  grow,
  rack,
  rise,
  slide,
  veil,
} from "@/motion/choreography/shapes";
import { defineStage } from "@/motion/choreography/stage";
import { ambientImage } from "./model";
import { Lean } from "@/motion/effects/lean";

/*
 * The home page: a cinema, then a programme, in a measure of its own.
 *
 * ── The measure ────────────────────────────────────────────────────────────
 *
 * A film's page is written on the golden ladder; the home page is not. It
 * keeps a beat, a crotchet at 120 (0.5 s), and climbs from rung to rung by a
 * fifth (×3/2) and then a fourth (×4/3): two rungs make an octave, so every
 * time is a beat, a dotted beat, or a half or a double of one. It reads as a
 * programme turning over: brisker than a film in the small things, as slow
 * as one in the large.
 *
 *   h(-8) 0.063  letters
 *   h(-6) 0.125  words, chips, the pieces of one line
 *   h(-5) 0.188  posters along a row; the stage's tick
 *   h(-4) 0.25   a face, a review, a line of prose: what is read one by one
 *   h(-3) 0.375  a rank under the crown; the step after a control
 *   h(-2) 0.5    a control; a heading's lead before what it heads
 *   h(-1) 0.75   small type: a number, a label, a fact
 *   h(0)  1      a line of type, a card, a face settling
 *   h(1)  1.5    a panel, a poster arriving, a picture coming up
 *   h(2)  2      a picture settling in its frame; the title card; a rule
 *   h(4)  4      light
 *   h(3)  3      the opening has said everything; the reel's clock starts
 *
 * The weight of a thing decides its rung, never the place it is in.
 *
 * ── The shape ──────────────────────────────────────────────────────────────
 *
 * I.   The opening (load). The picture comes up; halfway up the eyebrow
 *      racks in, the title card a quarter behind, then the billing, the
 *      logline and the two buttons, each a rung sooner than the last, all
 *      said inside three seconds. The programme answers on the right while
 *      the title is still settling: its billing, then each line dealt from
 *      the top. The member's greeting is said last, at the top.
 * II.  The programme. Each chapter opens with its number and its name: the
 *      number racks in, the words rise behind their line, and for half a
 *      second nothing else moves (`leads`); then the rule draws and what the
 *      chapter holds comes up in an order of its own:
 *        rows           posters run in from the side the row scrolls from
 *        trailers       a picture comes up out of the dark, the next ones
 *                       are dealt beside it
 *        what to watch  a board: every line turns over from its middle out
 *        the canon      a ceremony: its name is spelled from the middle, the
 *                       crown lands, the ranks settle under it one by one
 *        reviews        the cover comes up, its words are read down, the
 *                       briefs answer them in the other column
 *        community      the stacks of lists fan open, the faces gather from
 *                       the middle of the row
 * III. Scrolling is edited, not triggered: rows arriving together follow one
 *      another a tick apart, and a fast scroll shortens everything in
 *      proportion, down to half its length, never to a flash.
 */

/** A crotchet at 120. */
export const HOME_BEAT = 0.5;
const beat = beats(HOME_BEAT);

/**
 * Rung `n` of the home page's ladder, in seconds: a fifth above an even rung,
 * a fourth above an odd one, so `h(n + 2)` is always twice `h(n)`.
 */
const h = (n: number): number =>
  beat(2 ** (Math.floor(n / 2) + 1) * (n % 2 === 0 ? 1 : 3 / 2));

/**
 * How long the reel holds a picture, in seconds: twenty beats. The reel keeps
 * its own clock (reel.tsx), apart from the stage, so nothing the stage does to
 * an entrance can end a picture early.
 */
export const REEL_HOLD = beat(20);

/** When the reel's clock first starts, counted from the picture coming up. */
export const REEL_OPENING = h(3);

/** The picture's slow breath while it holds: a push in and back, never still. */
export const REEL_DRIFT = {
  duration: beat(64),
  ease: `cubic-bezier(${CURVES.drift.join(", ")})`,
} as const;

const press = { scale: 0.96, ...spring("touch") };

const pressPoster = { scale: 0.97, ...spring("touch") };

const lift: Moves = {
  hover: { y: -5, ...spring("touch") },
  rest: { ...spring("smooth") },
  press,
};

const nudge: Moves = {
  hover: { x: 5, ...spring("touch") },
  rest: { ...spring("smooth") },
};

const leaves: Moves["leave"] = { to: { opacity: 0 }, ...exit("snappy") };

/** A section whose pieces make its entrance; the section only leaves. */
const held: Moves = { leave: leaves };

/** A soft edge passing down: the curve of a line being read. */
const READ: readonly [number, number, number, number] = [0.3, 0.3, 0.3, 1];

/* A carousel card past its row: in place before the row is swiped to. */
const PAST_ROW = "var(--i, 0) + 1 - var(--deal-n, 99)";

const PARTS = [
  "backdrop",
  "eyebrow",
  "headline",
  "logo",
  "meta",
  "copy",
  "actions",
  "billing",
  "pick",
  "stripLine",
  "greet",
  "cutEyebrow",
  "cutTitle",
  "cutLogo",
  "cutMeta",
  "cutCopy",
  "cutActions",
  "heart",
  "number",
  "title",
  "marquee",
  "rule",
  "seam",
  "header",
  "blurb",
  "slide",
  "projection",
  "entry",
  "card",
  "crown",
  "rank",
  "figure",
  "cover",
  "lead",
  "byline",
  "review",
  "list",
  "member",
  "tag",
  "finale",
  "pitch",
  "cta",
  "slice",
  "fan",
] as const;

const SECTIONS = [
  "opening",
  "feature",
  "manifesto",
  "row",
  "screen",
  "watch",
  "slides",
  "slidesNext",
  "slidesBack",
  "canon",
  "reviews",
  "community",
  "join",
] as const;

type HomePartName = (typeof PARTS)[number];
type HomeScene = (typeof SECTIONS)[number];
type HomeMotion = Choreography<HomePartName, HomeScene>;
type Parts = NonNullable<HomeMotion["parts"]>;

/*
 * ── I. The opening ─────────────────────────────────────────────────────────
 *
 *   0      the picture begins to come up                  (h(1) long)
 *   0.75   light   it is halfway up: the eyebrow
 *   1      titled  the title card                          (h(2) long)
 *   1.375          the programme's billing on the right
 *   1.5            its lines, dealt from the top, an eighth apart
 *   1.75   billed  the facts, an eighth apart
 *   2.125          the logline, read down
 *   2.5            the buttons: frames at once, labels racked in
 *   2.875  rest
 *   3.375          the greeting, at the top
 *   3              the reel's clock starts
 *
 * A cut does not replay any of this. The old copy leaves, and the new one is
 * said again in the same order, short: eyebrow, title, facts, logline,
 * buttons, a rung apart, inside a second and a half.
 */
function opening(): Parts {
  return {
    backdrop: {
      scroll: { to: { y: "13%", opacity: 0.236 }, range: ["0px", "100vh"] },
      slots: {
        screen: {
          origin: "center 38%",
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: h(1),
            ease: CURVES.light,
          },
          scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
        },
        // the light spills from the picture once it is halfway up
        spill: {
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: h(4),
            ease: CURVES.light,
            cue: { with: "backdrop.screen", at: 1 / 2 },
          },
        },
      },
    },
    eyebrow: {
      enter: {
        on: "load",
        from: rack(8, { y: 6 }),
        duration: h(0),
        cover: h(-1),
        ease: CURVES.film,
        cue: { with: "light" },
      },
    },
    // a title set in plain type: each letter rises from behind its line
    headline: {
      text: {
        by: "char",
        mask: true,
        stagger: h(-8),
        budget: h(-1),
        enter: {
          on: "load",
          from: { y: "110%" },
          duration: h(1),
          ease: CURVES.glide,
          cue: { with: "titled" },
        },
      },
    },
    // a title card: out of the dark and a little too close, easing back
    logo: {
      enter: {
        on: "load",
        from: bloom(16, 1.1),
        duration: h(2),
        cover: h(0),
        ease: CURVES.film,
        cue: { with: "titled" },
      },
    },
    // the facts, one at a time, in the title's wake
    meta: {
      enter: {
        on: "load",
        from: rack(6, { y: 4 }),
        duration: h(-1),
        cover: h(-2),
        ease: CURVES.film,
        stagger: h(-6),
        budget: h(-3),
        cue: { with: "billed" },
      },
    },
    // the logline is read down under a soft edge
    copy: {
      enter: {
        on: "load",
        from: { ...veil("down"), y: 10 },
        duration: h(1),
        ease: READ,
        cue: { with: "billed", gap: h(-3) },
      },
    },
    // the frame is there at once and what it says racks in inside
    actions: {
      slots: {
        control: {
          enter: {
            on: "load",
            from: { opacity: 0, scale: 0.94, y: 6 },
            duration: h(-2),
            cover: h(-4),
            ease: CURVES.glide,
            stagger: h(-6),
            budget: h(-4),
            cue: { with: "copy", gap: h(-3) },
          },
        },
        face: {
          enter: {
            on: "load",
            from: rack(6),
            duration: h(-2),
            cover: h(-4),
            ease: CURVES.film,
            stagger: h(-6),
            budget: h(-4),
            cue: { with: "actions.control", gap: h(-6) },
          },
        },
      },
    },
    // the programme's billing: what is on, and which of it
    billing: {
      enter: {
        on: "load",
        from: rack(6, { y: 4 }),
        duration: h(-1),
        cover: h(-2),
        ease: CURVES.film,
        cue: { with: "titled", gap: h(-3) },
      },
    },
    // each line of the programme is dealt from the top, its rule drawn after
    pick: {
      enter: {
        on: "load",
        from: { ...rack(6), x: 16 },
        duration: h(-1),
        cover: h(-2),
        ease: CURVES.film,
        stagger: h(-5),
        budget: h(-1),
        cue: { with: "titled", gap: h(-2) },
      },
    },
    stripLine: {
      origin: "left center",
      enter: {
        on: "load",
        from: grow("left"),
        duration: h(0),
        ease: CURVES.film,
        stagger: h(-5),
        budget: h(-1),
        cue: { with: "pick", gap: h(-4) },
      },
    },
    // the greeting is said last, once the page is still
    greet: {
      enter: {
        on: "load",
        from: rack(6, { y: 6 }),
        duration: h(0),
        cover: h(-1),
        ease: CURVES.film,
        cue: { with: "rest", gap: h(-2) },
      },
    },
    // the same copy after a reel cut, said again in order: short, in view
    cutEyebrow: {
      enter: {
        on: "view",
        from: rack(8, { y: 6 }),
        duration: h(-1),
        cover: h(-2),
        ease: CURVES.film,
      },
    },
    cutTitle: {
      enter: {
        on: "view",
        from: rack(10, { y: 10 }),
        duration: h(0),
        cover: h(-2),
        ease: CURVES.glide,
        delay: h(-4),
      },
    },
    cutLogo: {
      enter: {
        on: "view",
        from: bloom(14, 1.08),
        duration: h(1),
        cover: h(-1),
        ease: CURVES.film,
        delay: h(-4),
      },
    },
    cutMeta: {
      enter: {
        on: "view",
        from: rack(6, { y: 4 }),
        duration: h(-1),
        cover: h(-2),
        ease: CURVES.film,
        stagger: h(-6),
        budget: h(-3),
        delay: h(-2),
      },
    },
    cutCopy: {
      enter: {
        on: "view",
        from: { ...veil("down"), y: 8 },
        duration: h(0),
        ease: READ,
        delay: h(-1),
      },
    },
    cutActions: {
      enter: {
        on: "view",
        from: { opacity: 0, scale: 0.96, y: 8 },
        duration: h(-2),
        cover: h(-4),
        ease: CURVES.glide,
        delay: h(-1) + h(-4),
      },
    },
    // a liked heart pops once as its count comes into view
    heart: {
      enter: {
        on: "view",
        from: { opacity: 0, scale: 0.6 },
        duration: h(-2),
        cover: h(-4),
        ease: CURVES.settle,
        delay: h(-1),
      },
    },
  };
}

const OPENING_MARKS = {
  light: { with: "backdrop.screen", at: 1 / 2 },
  titled: { with: "light", gap: h(-4) },
  billed: { with: "titled", gap: h(-1) },
  rest: { with: "actions.control", gap: h(-3) },
} as const;

/*
 * ── II. The chapter heads ──────────────────────────────────────────────────
 *
 * Two forms. A rail: the number and the name on the left, what it switches on
 * the right, a rule drawn under both from the left. A marquee, for the canon
 * alone: centred, its name spelled from the middle out and its seam drawn
 * from the middle to both sides. Either way the name speaks first (`leads`).
 */
function heads(): Parts {
  return {
    number: {
      enter: {
        on: "view",
        from: rack(6, { y: 4 }),
        duration: h(-1),
        cover: h(-2),
        ease: CURVES.film,
      },
    },
    title: {
      text: {
        by: "word",
        mask: true,
        stagger: 0,
        line: h(-6),
        enter: {
          on: "view",
          from: { y: "110%" },
          duration: h(0),
          ease: CURVES.glide,
          delay: h(-6),
        },
      },
    },
    marquee: {
      text: {
        by: "char",
        mask: true,
        order: "center",
        stagger: h(-8),
        budget: h(-2),
        enter: {
          on: "view",
          from: { y: "110%" },
          duration: h(0),
          ease: CURVES.glide,
          delay: h(-6),
        },
      },
    },
    rule: {
      origin: "left center",
      enter: {
        on: "view",
        from: grow("left"),
        duration: h(2),
        ease: CURVES.film,
      },
    },
    seam: {
      origin: "center",
      enter: {
        on: "view",
        from: grow("left"),
        duration: h(2),
        ease: CURVES.film,
      },
    },
    header: {
      enter: {
        on: "view",
        from: rise(8),
        duration: h(-1),
        cover: h(-2),
        ease: CURVES.glide,
        delay: h(-2),
      },
    },
    blurb: {
      enter: {
        on: "view",
        from: { ...veil("down"), y: 8 },
        duration: h(0),
        lines: h(-4),
        ease: READ,
      },
    },
  };
}

/* ── III. The chapters ──────────────────────────────────────────────────── */
function chapters(): Parts {
  return {
    // rows: posters run in from the side their row scrolls from; a card past
    // the row is in place before the row is swiped to
    slide: {
      enter: {
        on: "view",
        beyond: PAST_ROW,
        from: slide("right", 48),
        duration: h(1),
        cover: h(-1),
        ease: CURVES.glide,
        stagger: h(-5),
      },
    },

    // trailers: the picture comes up out of the dark, settling in its frame;
    // the next ones are dealt beside it
    projection: {
      enter: {
        on: "view",
        from: { opacity: 0, ...dark(0.236, 0.4) },
        duration: h(1),
        cover: h(-1),
        ease: CURVES.light,
      },
      slots: {
        image: {
          enter: {
            on: "view",
            from: { scale: 1.12 },
            duration: h(2),
            ease: CURVES.film,
          },
          hover: { scale: 1.055, ...spring("smooth") },
          rest: { ...spring("smooth") },
        },
      },
    },
    entry: {
      ...nudge,
      enter: {
        on: "view",
        from: slide("right", 24),
        duration: h(0),
        cover: h(-2),
        ease: CURVES.glide,
        stagger: h(-4),
        budget: h(0),
        delay: h(-2),
      },
    },

    // what to watch: a board, every line turning over from its middle out
    card: {
      ...lift,
      enter: {
        on: "view",
        from: { ...rise(24), scale: 0.96 },
        duration: h(1),
        cover: h(-2),
        ease: CURVES.glide,
      },
    },

    // the canon: the crown lands, the ranks settle under it one by one
    crown: {
      enter: {
        on: "view",
        scene: "canon",
        from: { ...rise(32), scale: 0.92 },
        duration: h(2),
        cover: h(-1),
        ease: CURVES.glide,
        delay: h(-1),
      },
    },
    rank: {
      ...nudge,
      enter: {
        on: "view",
        scene: "canon",
        from: rise(12),
        duration: h(0),
        cover: h(-2),
        ease: CURVES.glide,
        stagger: h(-3),
        budget: h(1),
        cue: { with: "crown", at: 1 / 2 },
      },
    },
    // a figure's digits roll to rest, one after the next
    figure: {
      enter: {
        on: "view",
        from: rise(12),
        duration: h(0),
        cover: h(-2),
        ease: CURVES.glide,
      },
      slots: {
        reel: {
          enter: {
            on: "view",
            from: { y: "calc(100% - 1lh)" },
            duration: h(1),
            ease: CURVES.film,
            stagger: h(-6),
            budget: h(-2),
          },
        },
      },
    },

    // reviews: the cover comes up and its picture settles; the lead is read
    // down, its byline after it; the briefs answer it in the other column
    cover: {
      enter: {
        on: "view",
        scene: "reviews",
        from: { opacity: 0, y: 24 },
        duration: h(1),
        cover: h(-1),
        ease: CURVES.film,
        delay: h(-1),
      },
      slots: {
        image: {
          enter: {
            on: "view",
            scene: "reviews",
            from: { scale: 1.2, bright: 0.5 },
            duration: h(2),
            ease: CURVES.film,
            delay: h(-1),
          },
          hover: { scale: 1.055, ...spring("smooth") },
          rest: { ...spring("smooth") },
        },
      },
    },
    lead: {
      enter: {
        on: "view",
        scene: "reviews",
        from: { ...veil("down"), y: 10 },
        duration: h(1),
        ease: READ,
        cue: { with: "cover", gap: h(-1) },
      },
    },
    byline: {
      enter: {
        on: "view",
        scene: "reviews",
        from: rack(6, { y: 4 }),
        duration: h(-1),
        cover: h(-2),
        ease: CURVES.film,
        cue: { after: "lead", gap: -h(-2) },
      },
    },
    review: {
      ...lift,
      enter: {
        on: "view",
        scene: "reviews",
        from: { ...veil("down"), y: 12 },
        duration: h(0),
        ease: READ,
        stagger: h(-4),
        budget: h(1),
        cue: { with: "lead", gap: h(-2) },
      },
    },

    // community: each list's stack fans open out of itself; faces gather
    list: {
      hover: { opacity: 0.8, ...spring("touch") },
      rest: { ...spring("smooth") },
      press,
      enter: {
        on: "view",
        from: rise(14),
        duration: h(1),
        cover: h(-2),
        ease: CURVES.glide,
      },
      slots: {
        poster: {
          enter: {
            on: "view",
            from: {
              x: "calc(var(--i, 0) * -62%)",
              rotate: "calc(var(--i, 0) * -2.5deg)",
            },
            duration: h(1),
            ease: CURVES.settle,
            delay: h(-4),
          },
        },
      },
    },
    member: {
      ...lift,
      enter: {
        on: "view",
        from: rise(12),
        duration: h(0),
        cover: h(-2),
        ease: CURVES.glide,
      },
      slots: {
        avatar: {
          enter: {
            on: "view",
            from: { opacity: 0, scale: 0.6 },
            duration: h(0),
            ease: CURVES.settle,
            delay: h(-4),
          },
        },
      },
    },

    // the guest's pages: the headline is said line by line, then the pitch
    tag: {
      enter: {
        on: "view",
        from: rack(6, { y: 4 }),
        duration: h(-1),
        cover: h(-2),
        ease: CURVES.film,
      },
    },
    finale: {
      text: {
        by: "word",
        mask: true,
        stagger: 0,
        line: h(-5),
        enter: {
          on: "view",
          from: { y: "110%" },
          duration: h(1),
          ease: CURVES.glide,
        },
      },
    },
    pitch: {
      enter: {
        on: "view",
        from: { ...veil("down"), y: 10 },
        duration: h(0),
        lines: h(-4),
        ease: READ,
      },
    },
    cta: {
      enter: {
        on: "view",
        from: { opacity: 0, scale: 0.94 },
        duration: h(-2),
        cover: h(-4),
        ease: CURVES.glide,
        delay: h(-4),
      },
    },
    slice: {
      enter: {
        on: "view",
        from: deal(28, 2),
        duration: h(1),
        cover: h(-2),
        ease: CURVES.glide,
      },
      slots: {
        image: {
          hover: { scale: 1.055, ...spring("smooth") },
          rest: { ...spring("smooth") },
        },
      },
    },
    fan: {
      ...lift,
      enter: {
        on: "view",
        from: deal(28, 2),
        duration: h(1),
        cover: h(-2),
        ease: CURVES.glide,
      },
    },
  };
}

export const HOME_MOTION: HomeMotion = {
  parts: { ...opening(), ...heads(), ...chapters() },
  sections: {
    opening: {
      scroll: { to: { y: -89, opacity: 0 }, range: ["5vh", "80vh"] },
    },
    feature: { leave: { to: { opacity: 0, y: -12 }, ...exit("snappy") } },
    manifesto: held,
    row: held,
    screen: held,
    watch: held,
    canon: held,
    reviews: held,
    community: held,
    join: held,
    // a new trailer: the old one goes, the new one comes up out of the dark
    slides: held,
    // a tab change slides the new set in from the side the tab lies on
    slidesNext: {
      leave: { to: { opacity: 0, x: -20 }, ...exit("snappy") },
      enter: {
        on: "view",
        from: slide("right", 28),
        duration: h(0),
        cover: h(-2),
        ease: CURVES.glide,
      },
    },
    slidesBack: {
      leave: { to: { opacity: 0, x: 20 }, ...exit("snappy") },
      enter: {
        on: "view",
        from: slide("left", 28),
        duration: h(0),
        cover: h(-2),
        ease: CURVES.glide,
      },
    },
  },
  kinds: {
    media: {
      hover: { y: -4, ...spring("touch") },
      press: pressPoster,
      rest: { ...spring("smooth") },
      slots: {
        image: {
          hover: { scale: 1.04, ...spring("smooth") },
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
      enter: {
        on: "view",
        along: "section",
        from: rise(8),
        duration: h(-1),
        cover: h(-2),
        ease: CURVES.glide,
        delay: h(-2),
      },
      slots: {
        tab: { follow: { of: ["color"], ...spring("touch") }, press },
      },
    },
    arrow: {
      enter: {
        on: "view",
        along: "section",
        from: { opacity: 0 },
        duration: h(-1),
        ease: CURVES.glide,
        delay: h(0),
      },
      hover: { opacity: 1, ...spring("touch") },
      rest: { ...spring("touch") },
      press,
    },
  },
};

export const HOME_OPTIONS = {
  scope: "home",
  // in-view pieces wait half a second for the opening before they may start
  opening: h(-2),
  inset: 0.2,
  // rows that arrive together follow one another a poster's step apart
  tempo: h(-5),
  // a fast scroll shortens an entrance in proportion, down to half of it
  patience: h(-2),
  glide: pan("smooth"),
  marks: OPENING_MARKS,
  // the board's lines and the community's rows turn over a little slower
  ticks: { watch: h(-4), community: h(-4) },
  // a line of the board, a row of faces, the fan of posters: from the middle
  fans: { card: "center", member: "center", fan: "center" },
  // a chapter's name, and the guest's headline, speak before what follows
  leads: { title: h(-2), marquee: h(-2), finale: h(-2) },
} as const;

const HOME = defineStage({
  ...HOME_OPTIONS,
  motion: HOME_MOTION,
  parts: PARTS,
  sections: SECTIONS,
});

const HomeStageRoot = HOME.StageRoot;
export const HomePart = HOME.Part;
export const HomeSection = HOME.Section;
export const HomeText = HOME.Text;
export const HomeCount = HOME.Count;
export const HomeSwap = HOME.Swap;

interface Lighting {
  lead: (src: string | null) => void;
}

const LightContext = createContext<Lighting>({
  lead: () => {},
});

export const useHomeLead = () => use(LightContext).lead;

export function HomeStage({
  backdrop,
  children,
  palette = null,
}: {
  backdrop: string | null;
  children: ReactNode;
  palette?: AmbientPalette | null;
}) {
  const [lead, setLead] = useState<string | null>(null);
  const lighting = useMemo(() => ({ lead: setLead }), []);

  return (
    <HomeStageRoot
      light={lead ?? ambientImage(backdrop)}
      lightPalette={palette}
    >
      <LightContext value={lighting}>
        <Lean />
        {children}
      </LightContext>
    </HomeStageRoot>
  );
}
