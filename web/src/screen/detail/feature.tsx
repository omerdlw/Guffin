"use client";

import type { Choreography, Moves } from "@/motion/choreography/choreo";
import { exit, pan, spring } from "@/motion/choreography/pace";
import {
  CURVES,
  bloom,
  deal,
  flare,
  gate,
  rack,
  rise,
  veil,
  wipe,
} from "@/motion/choreography/shapes";
import { defineStage } from "@/motion/choreography/stage";

/*
 * The feature: a film's or a series' own page, composed as acts.
 *
 * I.   The opening. The picture is the lead; nothing else speaks until it has
 *      found its shape. The title arrives slowly, the tagline answers it and
 *      is let finish; then the tempo breaks and the page reads down a line at
 *      a time: the billing, the scores, the controls, the friends.
 * II.  Reading. The tempo drops: the synopsis is uncovered from the top, the
 *      credits rack in label first.
 * III. People and pictures. Crowded and quick: the cast opens from its lead,
 *      each name after its card; the logos come on like signs; the stills
 *      open like a gate, one after another.
 * IV.  After. Calm reviews, fanned lists, the saga in order and slowly, the
 *      neighbours in one quick sweep.
 */

const press = { scale: 0.96, ...spring("touch") };
const leaves: Moves["leave"] = { to: { opacity: 0 }, ...exit("snappy") };

/** A section whose pieces make its entrance; the section only leaves. */
const held: Moves = { leave: leaves };

/** A camera move that ends without being seen to end. */
const READ: readonly [number, number, number, number] = [0.3, 0.3, 0.3, 1];

/* Act I's few constants: what the score leans on. */
const TITLE = 2;
const BILLING = 0.1;
/* Act III: one face, then the next, each let land before the following. */
const CAST_BEAT = 0.24;
/* Act IV: a review a step below the one before it. */
const REVIEW_STEP = 0.22;
/* A carousel card past its row: in place before the row is swiped to. */
const PAST_ROW = "var(--i, 0) + 1 - var(--deal-n, 99)";

const PARTS = [
  "backdrop", "kicker", "title", "logo", "meta", "score", "rule", "tagline",
  "role", "overview", "more", "poster", "stat", "action", "proof", "resume",
  "row", "link", "label", "value", "line", "episode", "airing", "prose",
  "header", "person", "cameo", "credit", "mark", "panel", "still", "name",
  "slide", "film", "control", "review", "star", "list", "awards", "meter",
  "laurel", "fold", "turn", "tile", "readout", "bar", "tick", "spine",
  "trace", "stamp", "entry", "season",
] as const;

const SECTIONS = [
  "view", "shelf", "cast", "casting", "slides", "row", "saga", "digest",
  "board", "reviews", "lists", "awards", "wall", "tiles", "career", "chart",
  "timeline", "year",
] as const;

type FeaturePart = (typeof PARTS)[number];
type FeatureScene = (typeof SECTIONS)[number];

/** The film's motion, which the series borrows from and rewrites in places. */
const MOTION: Choreography<FeaturePart, FeatureScene> = {
  parts: {
    /* ── Act I ────────────────────────────────────────────────────── */
    backdrop: {
      scroll: { to: { y: "13%" }, range: ["0px", "100vh"] },
      slots: {
        screen: {
          origin: "center 38%",
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: 0.6,
            ease: CURVES.linear,
          },
          scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
        },
        spill: {
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: 2.6,
            ease: CURVES.light,
            cue: { after: "backdrop.screen" },
          },
        },
      },
    },
    title: {
      text: {
        by: "char",
        order: "center",
        stagger: 0.05,
        budget: 0.4,
        enter: {
          on: "load",
          from: bloom(18, 1.24),
          duration: TITLE,
          cover: 1,
          ease: CURVES.film,
          cue: { with: "light" },
        },
      },
    },
    logo: {
      enter: {
        on: "load",
        from: bloom(22, 1.08),
        duration: TITLE,
        cover: 1.1,
        ease: CURVES.film,
        cue: { with: "light" },
      },
    },
    poster: {
      enter: {
        on: "load",
        from: { opacity: 0, y: 20, scale: 0.94 },
        duration: 1.8,
        ease: CURVES.film,
        cue: { with: "light" },
      },
    },
    kicker: {
      enter: {
        on: "load",
        from: rack(8, { y: 6 }),
        duration: 1.1,
        cover: 0.5,
        ease: CURVES.film,
        cue: { with: "titled", gap: -0.4 },
      },
    },
    // the tagline answers the title, word by word, and is let finish
    tagline: {
      text: {
        by: "word",
        stagger: 0.1,
        budget: 0.6,
        enter: {
          on: "load",
          from: rack(10, { y: 6 }),
          duration: 1,
          cover: 0.5,
          ease: CURVES.film,
          cue: { with: "titled" },
        },
      },
    },
    // then the billing, in the tagline's own hand: each fact racks into focus
    meta: {
      enter: {
        on: "load",
        from: rack(10, { y: 6 }),
        duration: 1,
        cover: 0.5,
        ease: CURVES.film,
        stagger: BILLING,
        budget: 0.3,
        cue: { with: "cut" },
      },
    },
    // then the scores, on the line below, when the billing has opened
    score: {
      enter: {
        on: "load",
        from: { opacity: 0, y: 8 },
        duration: 0.6,
        cover: 0.25,
        ease: CURVES.glide,
        stagger: BILLING,
        budget: 0.25,
        cue: { with: "meta", at: 0.7 },
      },
      slots: {
        reel: {
          enter: {
            on: "load",
            from: { y: "calc(100% - 1lh)" },
            duration: 1,
            ease: CURVES.snap,
            stagger: BILLING,
            budget: 0.25,
            cue: { with: "score", gap: 0.1 },
          },
        },
      },
    },
    action: {
      slots: {
        // the frame is there at once, at full width; what it says racks in
        control: {
          enter: {
            on: "load",
            from: { opacity: 0, scale: 0.94, y: 6 },
            duration: 0.55,
            cover: 0.25,
            ease: CURVES.glide,
            stagger: 0.07,
            budget: 0.21,
            cue: { with: "score", at: 0.75 },
          },
        },
        face: {
          enter: {
            on: "load",
            from: rack(6),
            duration: 0.5,
            cover: 0.3,
            ease: CURVES.film,
            stagger: 0.07,
            budget: 0.21,
            cue: { with: "action.control", gap: 0.14 },
          },
        },
      },
    },
    proof: {
      enter: {
        on: "load",
        from: rack(6, { y: 4 }),
        duration: 0.8,
        cover: 0.4,
        ease: CURVES.film,
        cue: { with: "action.control", at: 0.85 },
      },
      slots: {
        avatar: {
          enter: {
            on: "load",
            from: { opacity: 0, x: 18, scale: 0.7 },
            duration: 0.7,
            ease: CURVES.settle,
            stagger: 0.06,
            cue: { with: "proof", gap: 0.1 },
          },
        },
      },
    },
    role: {
      enter: { on: "load", from: rise(10), duration: 0.9, ease: CURVES.film, delay: 0.2 },
    },
    link: {
      enter: { on: "load", from: rise(10), duration: 0.9, ease: CURVES.film, delay: 0.2 },
      hover: { y: -3, ...spring("touch") },
      rest: { ...spring("touch") },
      press,
    },
    stat: {
      enter: {
        on: "load",
        from: rise(10),
        duration: 0.9,
        ease: CURVES.film,
        delay: 0.2,
        stagger: 0.04,
      },
    },
    more: {
      enter: { on: "load", from: rise(10), duration: 0.9, ease: CURVES.film, delay: 0.2 },
    },

    /* ── Act II: the tempo drops ──────────────────────────────────── */
    // below the fold it plays as it is seen; on a tall screen, after the rest
    overview: {
      enter: {
        on: "view",
        from: { ...veil("down"), y: 10 },
        duration: 2.6,
        ease: READ,
        hold: { with: "rest" },
      },
    },
    row: {},
    // the credits open from the middle column out, labels first
    label: {
      enter: {
        on: "view",
        from: rack(6, { y: 4 }),
        duration: 1.3,
        cover: 0.6,
        ease: CURVES.film,
        hold: { with: "overview", at: 0.35 },
      },
    },
    value: {
      enter: {
        on: "view",
        from: rack(8),
        duration: 1.5,
        cover: 0.7,
        ease: CURVES.film,
        delay: 0.32,
        hold: { with: "label" },
      },
      slots: {
        reel: {
          enter: {
            on: "view",
            from: { y: "calc(100% - 1lh)" },
            duration: 1.6,
            ease: CURVES.snap,
            delay: 0.32,
            hold: { with: "label" },
          },
        },
      },
    },
    line: {
      enter: { on: "view", from: rise(10), duration: 1.1, ease: CURVES.glide },
    },
    prose: {
      enter: { on: "view", from: { ...veil("down"), y: 10 }, duration: 1.9, ease: READ },
    },
    rule: {
      enter: { on: "view", from: wipe("left"), duration: 1.8, ease: CURVES.film },
    },
    header: {
      text: {
        by: "word",
        mask: true,
        stagger: 0,
        line: 0.08,
        enter: { on: "view", from: { y: "110%" }, duration: 1.4, ease: CURVES.glide },
      },
      slots: {
        rule: {
          enter: {
            on: "view",
            from: wipe("left"),
            duration: 2,
            ease: CURVES.film,
            delay: 0.3,
          },
        },
        actions: {
          enter: {
            on: "view",
            from: rise(8),
            duration: 0.9,
            ease: CURVES.glide,
            delay: 0.45,
          },
        },
      },
    },
    resume: {
      enter: { on: "view", from: rise(12), duration: 1.2, ease: CURVES.film },
      slots: {
        rule: {
          enter: { on: "view", from: wipe("left"), duration: 1.6, ease: CURVES.film },
        },
      },
    },

    /* ── Act III: crowded and quick ───────────────────────────────── */
    // the cast opens from its lead, each card after the one before
    person: {
      enter: {
        on: "view",
        scene: "cast",
        from: { ...wipe("bottom"), y: 24 },
        duration: 1.7,
        ease: CURVES.film,
        stagger: CAST_BEAT,
      },
      follow: { of: ["flex-grow"], ...spring("smooth") },
      slots: {
        picture: {
          enter: {
            on: "view",
            scene: "cast",
            from: { scale: 1.18, bright: 0.4 },
            duration: 2.4,
            ease: CURVES.film,
            stagger: CAST_BEAT,
          },
          follow: { of: ["scale"], ...spring("smooth") },
        },
        shade: {
          follow: { of: ["opacity"], ...spring("smooth") },
        },
        caption: {
          follow: { of: ["translate"], ...spring("touch") },
          hover: { y: 0, ...spring("smooth"), delay: 0.12 },
        },
        spine: {
          follow: { of: ["translate"], ...spring("smooth"), delay: 0.12 },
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
            delay: 0.12,
            stagger: 0.04,
          },
          rest: { ...exit("snappy") },
        },
      },
    },
    // each name after its card has landed
    credit: {
      enter: {
        on: "view",
        scene: "cast",
        from: rack(6, { y: 4 }),
        duration: 0.8,
        cover: 0.4,
        ease: CURVES.film,
        stagger: CAST_BEAT,
        cue: { with: "person", at: 0.6 },
      },
    },
    cameo: {
      enter: {
        on: "view",
        scene: "cast",
        from: rack(6, { y: 6 }),
        duration: 1,
        cover: 0.5,
        ease: CURVES.film,
        stagger: 0.06,
        cue: { with: "person", at: 0.22 },
      },
      hover: { y: -2, ...spring("touch") },
      rest: { ...spring("touch") },
    },
    // a sign comes on: too bright, then itself
    mark: {
      enter: {
        on: "view",
        scene: "tiles",
        from: flare(2.2, 0.96),
        duration: 1.2,
        cover: 0.45,
        ease: CURVES.film,
        stagger: 0.1,
      },
    },
    tile: {
      enter: {
        on: "view",
        scene: "tiles",
        from: deal(28, 2),
        duration: 1.7,
        ease: CURVES.glide,
        stagger: 0.08,
      },
    },
    // the first still opens like a gate, the rest after it
    still: {
      enter: {
        on: "view",
        scene: "slides",
        beyond: PAST_ROW,
        from: gate("vertical"),
        duration: 1.5,
        ease: CURVES.film,
        stagger: 0.12,
      },
      slots: {
        image: {
          enter: {
            on: "view",
            scene: "slides",
            beyond: PAST_ROW,
            from: { scale: 1.22 },
            duration: 2.4,
            ease: CURVES.film,
            stagger: 0.12,
          },
        },
      },
    },
    name: {
      enter: { on: "view", from: rack(6), duration: 1.1, ease: CURVES.film },
    },

    /* ── Act IV: after ────────────────────────────────────────────── */
    // the saga, slowly and in order
    panel: {
      enter: {
        on: "view",
        scene: "saga",
        from: gate("vertical"),
        duration: 1.3,
        ease: CURVES.film,
      },
    },
    film: {
      enter: {
        on: "view",
        scene: "saga",
        from: { ...rise(18), scale: 0.96 },
        duration: 1.3,
        ease: CURVES.film,
        stagger: 0.18,
        cue: { with: "panel", at: 0.45 },
      },
    },
    // the neighbours, in one quick sweep
    slide: {
      enter: {
        on: "view",
        scene: "row",
        beyond: PAST_ROW,
        from: deal(32, 1.5),
        duration: 1.3,
        ease: CURVES.glide,
        stagger: 0.09,
      },
    },
    // a column of reviews comes down a step at a time, each column its own
    review: {
      enter: {
        on: "view",
        scene: "digest",
        from: { ...veil("down"), y: 14 },
        duration: 1.6,
        ease: READ,
        stagger: REVIEW_STEP,
        delay: 0.25,
      },
      slots: {
        avatar: {
          enter: {
            on: "view",
            scene: "digest",
            from: { opacity: 0, x: -12, scale: 0.7 },
            duration: 0.8,
            ease: CURVES.settle,
            stagger: REVIEW_STEP,
            delay: 0.45,
          },
        },
      },
    },
    star: {
      enter: {
        on: "view",
        scene: "digest",
        from: wipe("left"),
        duration: 1.1,
        ease: CURVES.film,
        stagger: REVIEW_STEP,
        delay: 0.6,
      },
    },
    control: {
      enter: {
        on: "view",
        from: { opacity: 0, scale: 0.94 },
        duration: 0.6,
        cover: 0.25,
        ease: CURVES.glide,
      },
    },
    list: {
      rest: { ...spring("smooth") },
      press,
      enter: { on: "view", from: rise(14), duration: 1.3, ease: CURVES.glide },
      slots: {
        poster: {
          enter: {
            on: "view",
            from: {
              x: "calc(var(--i, 0) * -62%)",
              rotate: "calc(var(--i, 0) * -2.5deg)",
            },
            duration: 1.8,
            ease: CURVES.glide,
            delay: 0.15,
          },
        },
      },
    },
    awards: {
      enter: { on: "view", from: rise(12), duration: 1.2, ease: CURVES.glide },
    },
    meter: {
      enter: { on: "view", from: wipe("left"), duration: 1.5, ease: CURVES.film },
    },
    laurel: {
      enter: { on: "view", from: rise(10), duration: 1.2, ease: CURVES.glide },
    },
    fold: {
      follow: { of: ["grid-template-rows", "opacity"], ...spring("touch") },
    },
    turn: {
      follow: { of: ["transform"], ...spring("touch") },
    },
    readout: {
      enter: { on: "view", from: rise(10), duration: 1.2, ease: CURVES.glide },
    },
    tick: {
      enter: { on: "view", from: rise(8), duration: 1.1, ease: CURVES.glide },
    },
    bar: {
      enter: { on: "view", from: wipe("left"), duration: 1.4, ease: CURVES.film },
    },
    spine: {
      enter: { on: "view", from: rise(10), duration: 1.2, ease: CURVES.glide },
    },
    trace: {
      follow: {
        of: ["translate", "width", "height", "opacity"],
        ...spring("touch"),
      },
    },
    stamp: {
      enter: {
        on: "view",
        from: { opacity: 0, scale: 0.94 },
        duration: 0.6,
        cover: 0.3,
        ease: CURVES.glide,
        delay: 0.5,
      },
    },
    entry: {
      enter: { on: "view", from: rise(10), duration: 1.2, ease: CURVES.glide },
    },
    episode: {
      text: {
        by: "char",
        order: "center",
        stagger: 0.03,
        budget: 0.3,
        enter: { on: "view", from: bloom(12, 1.2), duration: 0.9, cover: 0.45, ease: CURVES.film },
      },
    },
    airing: {
      enter: { on: "view", from: rack(6), duration: 0.8, ease: CURVES.film, delay: 0.18 },
    },
  },
  sections: {
    view: {
      enter: { on: "view", from: rise(10), duration: 0.9, ease: CURVES.glide },
      leave: leaves,
    },
    shelf: held,
    cast: held,
    slides: held,
    row: held,
    saga: held,
    reviews: held,
    digest: held,
    board: held,
    lists: held,
    awards: held,
    tiles: held,
    chart: {
      enter: { on: "view", from: rise(12), duration: 1, ease: CURVES.glide },
      leave: leaves,
    },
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
        tab: { follow: { of: ["color"], ...spring("touch") }, press },
      },
    },
    arrow: {
      enter: {
        on: "view",
        along: "section",
        from: { opacity: 0 },
        duration: 0.6,
        ease: CURVES.glide,
        delay: 0.7,
      },
      hover: { opacity: 1, ...spring("touch") },
      rest: { ...spring("touch") },
      press,
    },
  },
};

const FEATURE = defineStage({
  scope: "feature",
  opening: 0.35,
  inset: 0.2,
  tempo: 0.16,
  patience: 0.9,
  glide: pan("smooth"),

  /*
   * The opening reads from the top down, one line at a time: each starts as
   * the one above it has nearly landed, never while it is still speaking.
   *
   *   light   the picture has found its shape          0.8s
   *   titled  the title is readable                     1.8s
   *   cut     the tagline has had its say; tempo breaks 3.2s
   *   rest    the friends have arrived                  ~5s
   */
  marks: {
    light: { with: "backdrop.screen", at: 1, gap: 0.2 },
    titled: { with: "light", gap: 1 },
    cut: { after: "tagline.text", gap: -0.25 },
    rest: { with: "proof", at: 0.55 },
  },
  // the cast is read a face at a time, not dealt out like cards
  ticks: { cast: CAST_BEAT },
  fans: { label: "center", value: "center" },
  // the poster the hand chose flies into the dock: across first, down after,
  // and it lands at speed's end rather than crawling the last few pixels
  handoff: { duration: 1.05, ease: [0.4, 0, 0.12, 1], arc: [0.62, 0, 0.2, 1] },
  motion: MOTION,
  parts: PARTS,
  sections: SECTIONS,
});

/*
 * The serial: a series' own page. It borrows the film's acts and changes its
 * character where a series is not a film. A title card, not a premiere: the
 * name cuts in, read left to right, crisp and short. Then the page keeps time
 * like a run of episodes: every line below lands on an even beat, and the
 * seasons light up one after another on the same steady tick.
 */
const EPISODE = 0.42;

const SERIAL = defineStage({
  scope: "serial",
  opening: 0.3,
  inset: 0.2,
  tempo: 0.1,
  patience: 0.85,
  glide: pan("smooth"),

  /*
   *   light   the picture has found its shape          0.7s
   *   titled  the title card has cut in                 1.4s
   *   cut     the tagline has had its say; the beat starts
   *   b1..b3  one even beat a line: billing, scores, controls
   *   rest    the controls have landed
   */
  marks: {
    light: { with: "backdrop.screen", at: 1, gap: 0.1 },
    titled: { with: "light", gap: 0.7 },
    cut: { after: "tagline.text", gap: -0.2 },
    b1: { with: "cut", gap: EPISODE },
    b2: { with: "b1", gap: EPISODE },
    rest: { with: "b2", gap: EPISODE + 0.2 },
  },
  ticks: { cast: CAST_BEAT },
  fans: { label: "center", value: "center" },
  handoff: { duration: 0.9, ease: [0.4, 0, 0.12, 1], arc: [0.55, 0, 0.2, 1] },

  motion: {
    ...MOTION,
    parts: {
      ...MOTION.parts,
      // the title card: read in order, racked into focus, short
      title: {
        text: {
          by: "char",
          stagger: 0.03,
          budget: 0.35,
          enter: {
            on: "load",
            from: rack(14, { x: -6 }),
            duration: 1.2,
            cover: 0.6,
            ease: CURVES.glide,
            cue: { with: "light" },
          },
        },
      },
      logo: {
        enter: {
          on: "load",
          from: { ...rack(16), ...wipe("left") },
          duration: 1.3,
          cover: 0.7,
          ease: CURVES.glide,
          cue: { with: "light" },
        },
      },
      tagline: {
        text: {
          by: "word",
          stagger: 0.08,
          budget: 0.5,
          enter: {
            on: "load",
            from: rack(8, { y: 5 }),
            duration: 0.9,
            cover: 0.45,
            ease: CURVES.film,
            cue: { with: "titled" },
          },
        },
      },
      // each line on its beat
      meta: {
        enter: {
          on: "load",
          from: rack(8, { y: 5 }),
          duration: 0.8,
          cover: 0.4,
          ease: CURVES.film,
          stagger: 0.06,
          budget: 0.24,
          cue: { with: "cut" },
        },
      },
      score: {
        enter: {
          on: "load",
          from: { opacity: 0, y: 8 },
          duration: 0.5,
          cover: 0.2,
          ease: CURVES.glide,
          stagger: 0.06,
          budget: 0.24,
          cue: { with: "b1" },
        },
        slots: {
          reel: {
            enter: {
              on: "load",
              from: { y: "calc(100% - 1lh)" },
              duration: 0.9,
              ease: CURVES.snap,
              stagger: 0.06,
              budget: 0.24,
              cue: { with: "score", gap: 0.08 },
            },
          },
        },
      },
      action: {
        slots: {
          control: {
            enter: {
              on: "load",
              from: { opacity: 0, scale: 0.94, y: 6 },
              duration: 0.5,
              cover: 0.22,
              ease: CURVES.glide,
              stagger: 0.06,
              budget: 0.18,
              cue: { with: "b2" },
            },
          },
          face: {
            enter: {
              on: "load",
              from: rack(6),
              duration: 0.45,
              cover: 0.25,
              ease: CURVES.film,
              stagger: 0.06,
              budget: 0.18,
              cue: { with: "action.control", gap: 0.12 },
            },
          },
        },
      },
      overview: {
        enter: {
          on: "view",
          from: { ...veil("down"), y: 10 },
          duration: 1.8,
          ease: READ,
          hold: { with: "rest" },
        },
      },
      // the seasons, one after another on the page's tick, like a run
      season: {
        enter: {
          on: "view",
          from: { ...wipe("left"), x: 20 },
          duration: 0.9,
          ease: CURVES.glide,
          hold: { with: "overview", at: 0.3 },
        },
        slots: {
          image: {
            enter: {
              on: "view",
              from: { scale: 1.16, bright: 0.5 },
              duration: 1.5,
              ease: CURVES.film,
              hold: { with: "season" },
            },
          },
        },
      },
      label: {
        enter: {
          on: "view",
          from: rack(6, { y: 4 }),
          duration: 0.8,
          cover: 0.4,
          ease: CURVES.film,
          hold: { with: "season", at: 0.6 },
        },
      },
    },
  },
  parts: PARTS,
  sections: SECTIONS,
});

export const FeatureStageRoot = FEATURE.StageRoot;
export const FeatureSection = FEATURE.Section;
export const SerialStageRoot = SERIAL.StageRoot;
