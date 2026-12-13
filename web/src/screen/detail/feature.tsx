"use client";

import { golden, PHI } from "@/motion/choreography/beat";
import type { Choreography, Moves } from "@/motion/choreography/choreo";
import { exit, pan, spring } from "@/motion/choreography/pace";
import {
  CURVES,
  bloom,
  deal,
  flare,
  grow,
  rack,
  rise,
  veil,
  wipe,
} from "@/motion/choreography/shapes";
import { defineStage } from "@/motion/choreography/stage";

/*
 * The feature: a film's or a series' own page, top to bottom, in one measure.
 *
 * ── The measure ────────────────────────────────────────────────────────────
 *
 * Every time on the page is a rung of the golden ladder, φⁿ seconds, g(n).
 * Each rung is the sum of the two below it, so lengths and gaps written on it
 * add up to one another: what follows lands where what came before ends.
 *
 *   g(-5) 0.090  letters
 *   g(-4) 0.146  words, chips, the pieces of one line
 *   g(-3) 0.236  cards dealt in a row (tiles, stills, neighbours)
 *   g(-2) 0.382  a face, a review, a line of prose: what is read one by one
 *   g(-1) 0.618  a control; a heading's lead before what it heads
 *   g(0)  1      small type: a label, a name, a value, a star
 *   g(1)  1.618  a line of type, a card, a panel
 *   g(2)  2.618  a picture settling in its frame; the title
 *   g(3)  4.236  light
 *
 * The weight of a thing decides its rung, never the place it is in: a name is
 * g(0) in the cast and in the credits alike, a picture is g(2) wherever it is.
 *
 * ── The shape ──────────────────────────────────────────────────────────────
 *
 * I.   The opening (load). Slows, then breathes, then quickens to rest: the
 *      picture, the title over it, the tagline, then each line below a rung
 *      sooner than the one before. The synopsis comes up on the rest.
 * II.  Reading. The synopsis and prose come down under a veil, a line at a
 *      time: g(0) and g(-2) more for every line, so five lines read as calmly
 *      as two. The credits follow a golden second behind it, from the middle.
 * III. Sections. Each one is a small scene in the same anatomy: its heading
 *      says its name (words rising, g(1)), its rule draws (g(2)), and what it
 *      heads waits a lead, g(-1), then comes up in its own order.
 * IV.  Scrolling is edited, not triggered: a piece starts once it is a
 *      φ⁻³ of the frame inside, rows arriving together follow one another a
 *      g(-3) apart, and a fast scroll shortens everything in proportion,
 *      down to φ⁻² of its length, never to a flash.
 */

const g = golden;

const press = { scale: 0.96, ...spring("touch") };
const leaves: Moves["leave"] = { to: { opacity: 0 }, ...exit("snappy") };

/** A section whose pieces make its entrance; the section only leaves. */
const held: Moves = { leave: leaves };

/** A camera move that ends without being seen to end. */
const READ: readonly [number, number, number, number] = [0.3, 0.3, 0.3, 1];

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
type FeatureMotion = Choreography<FeaturePart, FeatureScene>;
type Parts = NonNullable<FeatureMotion["parts"]>;

/*
 * ── I. The opening ─────────────────────────────────────────────────────────
 *
 *   0       the picture begins to come up                (g(1) long)
 *   1       light   it is 0.618 up: title, logo, poster   (g(2) long)
 *   1.618   the kicker
 *   2       titled  the tagline answers, word by word     (g(1) long)
 *   3.618   cut     the billing
 *   4.236           the scores    (= g(3): the tagline has finished)
 *   4.618           the controls
 *   4.854           the friends
 *   5       rest    the synopsis comes up
 *
 * Focus pulls are light (a few pixels): a heavy blur on large type reads as
 * lag. What is slow here is time, not weight.
 */
function opening(): Parts {
  return {
    backdrop: {
      scroll: { to: { y: "13%" }, range: ["0px", "100vh"] },
      slots: {
        screen: {
          origin: "center 38%",
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: g(1),
            ease: CURVES.light,
          },
          scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
        },
        // the light spills from the picture once it is a golden section up
        spill: {
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: g(3),
            ease: CURVES.light,
            cue: { with: "backdrop.screen", at: 1 / PHI },
          },
        },
      },
    },
    // from its middle outwards, a little too close, coming into focus
    title: {
      text: {
        by: "char",
        order: "center",
        stagger: g(-4),
        budget: g(-1),
        enter: {
          on: "load",
          from: bloom(10, 1.12),
          duration: g(2),
          cover: g(1),
          ease: CURVES.film,
          cue: { with: "light" },
        },
      },
    },
    logo: {
      enter: {
        on: "load",
        from: bloom(12, 1.08),
        duration: g(2),
        cover: g(1),
        ease: CURVES.film,
        cue: { with: "light" },
      },
    },
    poster: {
      enter: {
        on: "load",
        from: { opacity: 0, y: 16, scale: 0.96 },
        duration: g(2),
        cover: g(1),
        ease: CURVES.film,
        cue: { with: "light" },
      },
    },
    kicker: {
      enter: {
        on: "load",
        from: rack(6, { y: 5 }),
        duration: g(1),
        cover: g(0),
        ease: CURVES.film,
        cue: { with: "titled", gap: -g(-2) },
      },
    },
    // the tagline answers the title, word by word, and is let finish
    tagline: {
      text: {
        by: "word",
        stagger: g(-3),
        budget: g(-1),
        enter: {
          on: "load",
          from: rack(8, { y: 6 }),
          duration: g(1),
          cover: g(0),
          ease: CURVES.film,
          cue: { with: "titled" },
        },
      },
    },
    // then the billing, in the tagline's own hand
    meta: {
      enter: {
        on: "load",
        from: rack(8, { y: 5 }),
        duration: g(0),
        cover: g(-1),
        ease: CURVES.film,
        stagger: g(-4),
        budget: g(-2),
        cue: { with: "cut" },
      },
    },
    // the scores on the line below, their figures rolling to rest
    score: {
      enter: {
        on: "load",
        from: { opacity: 0, y: 8 },
        duration: g(0),
        cover: g(-2),
        ease: CURVES.glide,
        stagger: g(-4),
        budget: g(-2),
        cue: { with: "meta", gap: g(-1) },
      },
      slots: {
        reel: {
          enter: {
            on: "load",
            from: { y: "calc(100% - 1lh)" },
            duration: g(1),
            ease: CURVES.snap,
            stagger: g(-4),
            budget: g(-2),
            cue: { with: "score", gap: g(-3) },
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
            duration: g(-1),
            cover: g(-2),
            ease: CURVES.glide,
            stagger: g(-4),
            budget: g(-2),
            cue: { with: "score", gap: g(-2) },
          },
        },
        face: {
          enter: {
            on: "load",
            from: rack(6),
            duration: g(-1),
            cover: g(-2),
            ease: CURVES.film,
            stagger: g(-4),
            budget: g(-2),
            cue: { with: "action.control", gap: g(-3) },
          },
        },
      },
    },
    proof: {
      enter: {
        on: "load",
        from: rack(6, { y: 4 }),
        duration: g(0),
        cover: g(-1),
        ease: CURVES.film,
        cue: { with: "action.control", gap: g(-3) },
      },
      slots: {
        avatar: {
          enter: {
            on: "load",
            from: { opacity: 0, x: 18, scale: 0.7 },
            duration: g(0),
            ease: CURVES.settle,
            stagger: g(-4),
            cue: { with: "proof", gap: g(-3) },
          },
        },
      },
    },
    // the other heroes' small lines (reviews board, …): a line, a step late
    role: {
      enter: { on: "load", from: rise(10), duration: g(1), ease: CURVES.film, delay: g(-3) },
    },
    link: {
      enter: { on: "load", from: rise(10), duration: g(1), ease: CURVES.film, delay: g(-3) },
      hover: { y: -3, ...spring("touch") },
      rest: { ...spring("touch") },
      press,
    },
    stat: {
      enter: {
        on: "load",
        from: rise(10),
        duration: g(1),
        ease: CURVES.film,
        delay: g(-3),
        stagger: g(-4),
      },
    },
    more: {
      enter: { on: "load", from: rise(10), duration: g(1), ease: CURVES.film, delay: g(-3) },
    },
  };
}

const OPENING_MARKS = {
  light: { with: "backdrop.screen", at: 1 / PHI },
  titled: { with: "light", gap: g(0) },
  cut: { after: "tagline.text", gap: -g(-1) },
  rest: { with: "proof", gap: g(-4) },
} as const;

/*
 * ── II. Reading ────────────────────────────────────────────────────────────
 *
 * A paragraph comes down under a soft veil, a line at a time. Its length is
 * g(0) and g(-2) for each line it is set in: two lines take 1.8 s, five take
 * 2.9 s, so every line is given the same time to be read.
 */
const reading = (more: Partial<NonNullable<Moves["enter"]>> = {}): Moves => ({
  enter: {
    on: "view",
    from: { ...veil("down"), y: 10 },
    duration: g(0),
    lines: g(-2),
    ease: READ,
    ...more,
  },
});

function reads(): Parts {
  return {
    overview: reading({ hold: { with: "rest" } }),
    prose: reading(),
    row: {},
    // the credits, a golden second behind the synopsis, from the middle out
    label: {
      enter: {
        on: "view",
        from: rack(6, { y: 4 }),
        duration: g(1),
        cover: g(0),
        ease: CURVES.film,
        hold: { with: "overview", gap: g(0) },
      },
    },
    value: {
      enter: {
        on: "view",
        from: rack(8),
        duration: g(1),
        cover: g(0),
        ease: CURVES.film,
        delay: g(-2),
        hold: { with: "label" },
      },
      slots: {
        reel: {
          enter: {
            on: "view",
            from: { y: "calc(100% - 1lh)" },
            duration: g(1),
            ease: CURVES.snap,
            delay: g(-2),
            hold: { with: "label" },
          },
        },
      },
    },
    line: {
      enter: { on: "view", from: rise(10), duration: g(1), ease: CURVES.glide },
    },
  };
}

/*
 * ── III. Sections ──────────────────────────────────────────────────────────
 *
 * The anatomy every section shares: the heading's words rise behind their
 * mask (g(1)), its rule draws from the left a step behind (g(2) after
 * g(-2)), its actions come last (g(0) after g(-1)). The stage holds what the
 * heading heads for a lead of g(-1) (`leads`).
 */
function sections(): Parts {
  /* One face, then the next, each let land before the following. */
  const face = g(-2);
  /* One review a step below the one before it. */
  const step = g(-2);
  return {
    header: {
      text: {
        by: "word",
        mask: true,
        stagger: 0,
        line: g(-4),
        enter: { on: "view", from: { y: "110%" }, duration: g(1), ease: CURVES.glide },
      },
      slots: {
        rule: {
          enter: {
            on: "view",
            from: grow("left"),
            duration: g(2),
            ease: CURVES.film,
            delay: g(-2),
          },
        },
        actions: {
          enter: {
            on: "view",
            from: rise(8),
            duration: g(0),
            ease: CURVES.glide,
            delay: g(-1),
          },
        },
      },
    },
    rule: {
      enter: { on: "view", from: grow("left"), duration: g(2), ease: CURVES.film },
    },
    resume: {
      enter: { on: "view", from: rise(12), duration: g(1), ease: CURVES.film },
      slots: {
        rule: {
          enter: { on: "view", from: grow("left"), duration: g(2), ease: CURVES.film },
        },
      },
    },

    // the cast: each card uncovered from its foot, its picture settling
    // inside it a rung slower, its name once the card has landed
    person: {
      enter: {
        on: "view",
        scene: "cast",
        from: { ...wipe("bottom"), y: 20 },
        duration: g(1),
        ease: CURVES.film,
        stagger: face,
      },
      follow: { of: ["flex-grow"], ...spring("smooth") },
      slots: {
        picture: {
          enter: {
            on: "view",
            scene: "cast",
            from: { scale: 1.14, bright: 0.4 },
            duration: g(2),
            ease: CURVES.film,
            stagger: face,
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
    credit: {
      enter: {
        on: "view",
        scene: "cast",
        from: rack(6, { y: 4 }),
        duration: g(0),
        cover: g(-1),
        ease: CURVES.film,
        stagger: face,
        cue: { with: "person", gap: g(0) },
      },
    },
    cameo: {
      enter: {
        on: "view",
        scene: "cast",
        from: rack(6, { y: 6 }),
        duration: g(0),
        cover: g(-1),
        ease: CURVES.film,
        stagger: g(-4),
        cue: { with: "person", gap: g(-1) },
      },
      hover: { y: -2, ...spring("touch") },
      rest: { ...spring("touch") },
    },

    // the companies: a sign comes on, too bright, then itself
    mark: {
      enter: {
        on: "view",
        scene: "tiles",
        from: flare(2.2, 0.96),
        duration: g(1),
        cover: g(0),
        ease: CURVES.film,
        stagger: g(-3),
      },
    },
    tile: {
      enter: {
        on: "view",
        scene: "tiles",
        from: deal(28, 2),
        duration: g(1),
        ease: CURVES.glide,
        stagger: g(-3),
      },
    },

    // the stills: one after another, each picture settling in its frame
    still: {
      enter: {
        on: "view",
        scene: "slides",
        beyond: PAST_ROW,
        from: { opacity: 0 },
        duration: g(1),
        ease: CURVES.film,
        stagger: g(-3),
      },
      slots: {
        image: {
          enter: {
            on: "view",
            scene: "slides",
            beyond: PAST_ROW,
            from: { scale: 1.16 },
            duration: g(2),
            ease: CURVES.film,
            stagger: g(-3),
          },
        },
      },
    },
    name: {
      enter: { on: "view", from: rack(6), duration: g(0), cover: g(-1), ease: CURVES.film },
    },

    // the reviews: a column comes down a step at a time; in each, the text,
    // then its face, then its stars, a rung apart
    review: {
      enter: {
        on: "view",
        scene: "digest",
        from: { ...veil("down"), y: 14 },
        duration: g(1),
        ease: READ,
        stagger: step,
        delay: g(-2),
      },
      slots: {
        avatar: {
          enter: {
            on: "view",
            scene: "digest",
            from: { opacity: 0, x: -12, scale: 0.7 },
            duration: g(0),
            ease: CURVES.settle,
            stagger: step,
            delay: g(-1),
          },
        },
      },
    },
    star: {
      enter: {
        on: "view",
        scene: "digest",
        from: wipe("left"),
        duration: g(1),
        ease: CURVES.film,
        stagger: step,
        delay: g(0),
      },
    },
    control: {
      enter: {
        on: "view",
        from: { opacity: 0, scale: 0.94 },
        duration: g(-1),
        cover: g(-2),
        ease: CURVES.glide,
      },
    },

    // the lists: each card rises, its posters fan out of one another
    list: {
      rest: { ...spring("smooth") },
      press,
      enter: { on: "view", from: rise(14), duration: g(1), ease: CURVES.glide },
      slots: {
        poster: {
          enter: {
            on: "view",
            from: {
              x: "calc(var(--i, 0) * -62%)",
              rotate: "calc(var(--i, 0) * -2.5deg)",
            },
            duration: g(1),
            ease: CURVES.glide,
            delay: g(-3),
          },
        },
      },
    },

    // the saga: its panel, then its films in order, slowly
    panel: {
      enter: {
        on: "view",
        scene: "saga",
        from: { opacity: 0, scale: 0.96 },
        duration: g(1),
        ease: CURVES.film,
      },
    },
    film: {
      enter: {
        on: "view",
        scene: "saga",
        from: { ...rise(18), scale: 0.96 },
        duration: g(1),
        ease: CURVES.film,
        stagger: g(-2),
        cue: { with: "panel", gap: g(-1) },
      },
    },

    // the neighbours (and a series' seasons row): one sweep, dealt
    slide: {
      enter: {
        on: "view",
        scene: "row",
        beyond: PAST_ROW,
        from: deal(32, 1.5),
        duration: g(1),
        ease: CURVES.glide,
        stagger: g(-3),
      },
    },

    // the awards view
    awards: {
      enter: { on: "view", from: rise(12), duration: g(1), ease: CURVES.glide },
    },
    meter: {
      enter: { on: "view", from: grow("left"), duration: g(2), ease: CURVES.film },
    },
    laurel: {
      enter: { on: "view", from: rise(10), duration: g(1), ease: CURVES.glide },
    },
    fold: {
      follow: { of: ["grid-template-rows", "opacity"], ...spring("touch") },
    },
    turn: {
      follow: { of: ["transform"], ...spring("touch") },
    },
    readout: {
      enter: { on: "view", from: rise(10), duration: g(1), ease: CURVES.glide },
    },
    tick: {
      enter: { on: "view", from: rise(8), duration: g(1), ease: CURVES.glide },
    },
    bar: {
      enter: { on: "view", from: grow("left"), duration: g(2), ease: CURVES.film },
    },
    spine: {
      enter: { on: "view", from: rise(10), duration: g(1), ease: CURVES.glide },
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
        duration: g(-1),
        cover: g(-2),
        ease: CURVES.glide,
        delay: g(-1),
      },
    },
    entry: {
      enter: { on: "view", from: rise(10), duration: g(1), ease: CURVES.glide },
    },

    // a season's episodes
    episode: {
      text: {
        by: "char",
        order: "center",
        stagger: g(-5),
        budget: g(-1),
        enter: {
          on: "view",
          from: bloom(10, 1.12),
          duration: g(1),
          cover: g(0),
          ease: CURVES.film,
        },
      },
    },
    airing: {
      enter: { on: "view", from: rack(6), duration: g(0), ease: CURVES.film, delay: g(-3) },
    },
  };
}

function compose(own: Parts = {}): FeatureMotion {
  return {
    parts: { ...opening(), ...reads(), ...sections(), ...own },
    sections: {
      view: {
        enter: { on: "view", from: rise(10), duration: g(1), ease: CURVES.glide },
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
        enter: { on: "view", from: rise(12), duration: g(1), ease: CURVES.glide },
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
          duration: g(0),
          ease: CURVES.glide,
          delay: g(0),
        },
        hover: { opacity: 1, ...spring("touch") },
        rest: { ...spring("touch") },
        press,
      },
    },
  };
}

/** The film's page. */
export const FEATURE_MOTION: FeatureMotion = compose();

export const FEATURE_OPTIONS = {
  scope: "feature",
  opening: g(0),
  // a piece starts once it is a φ⁻³ of the frame inside
  inset: g(-3),
  // rows that arrive together follow one another a card's step apart
  tempo: g(-3),
  // a fast scroll shortens an entrance in proportion, down to φ⁻² of it
  patience: g(-2),
  glide: pan("smooth"),
  marks: OPENING_MARKS,
  ticks: { cast: g(-2) },
  fans: { label: "center", value: "center" },
  // a heading says its name before what it heads comes up
  leads: { header: g(-1) },
  // the poster the hand chose flies into the dock: across first, down after
  handoff: { duration: g(0), ease: [0.4, 0, 0.12, 1], arc: [0.6, 0, 0.2, 1] },
} as const;

const FEATURE = defineStage({
  ...FEATURE_OPTIONS,
  motion: FEATURE_MOTION,
  parts: PARTS,
  sections: SECTIONS,
});

/*
 * A series' page: the same page in the same measure. What only a series has
 * is its seasons under the synopsis: they light up one after another, a
 * golden second behind the synopsis, and the credits follow them.
 */
export const SERIAL_MOTION: FeatureMotion = compose({
  season: {
    enter: {
      on: "view",
      from: { ...wipe("left"), x: 16 },
      duration: g(1),
      ease: CURVES.glide,
      hold: { with: "overview", gap: g(0) },
    },
    slots: {
      image: {
        enter: {
          on: "view",
          from: { scale: 1.12, bright: 0.5 },
          duration: g(2),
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
      duration: g(1),
      cover: g(0),
      ease: CURVES.film,
      hold: { with: "season", gap: g(0) },
    },
  },
});

export const SERIAL_OPTIONS = { ...FEATURE_OPTIONS, scope: "serial" } as const;

const SERIAL = defineStage({
  ...SERIAL_OPTIONS,
  motion: SERIAL_MOTION,
  parts: PARTS,
  sections: SECTIONS,
});

export const FeatureStageRoot = FEATURE.StageRoot;
export const FeatureSection = FEATURE.Section;
export const SerialStageRoot = SERIAL.StageRoot;
