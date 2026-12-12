"use client";

import { type Beats, beats } from "@/motion/choreography/beat";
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
 * II.  Reading. The tempo drops: the synopsis comes up on the opening's last
 *      beat, the credits rack in label first.
 * III. People and pictures. Crowded and quick: the cast opens from its lead,
 *      each name after its card; the logos come on like signs; the stills
 *      come up one after another, each picture settling in its frame.
 * IV.  After. Calm reviews, fanned lists, the saga in order and slowly, the
 *      neighbours in one quick sweep.
 */

const press = { scale: 0.96, ...spring("touch") };
const leaves: Moves["leave"] = { to: { opacity: 0 }, ...exit("snappy") };

/** A section whose pieces make its entrance; the section only leaves. */
const held: Moves = { leave: leaves };

/** A camera move that ends without being seen to end. */
const READ: readonly [number, number, number, number] = [0.3, 0.3, 0.3, 1];

/* A carousel card past its row: in place before the row is swiped to. */
const PAST_ROW = "var(--i, 0) + 1 - var(--deal-n, 99)";

/*
 * Each page keeps its own pulse. The film's is broad: a lens coming to rest.
 * Every entrance is written in its beats; durations come from a few lengths
 * (1, 2, 3, 4, 6, 8 beats), staggers from its halves, thirds and quarters.
 */
export const FEATURE_BEAT = 0.36;
/* The series' is even and quicker: a run of episodes, not a premiere. */
export const SERIAL_BEAT = 0.3;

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

/*
 * The acts, in beats. While the page scrolls only transform, opacity and a
 * picture's filter move: what was a wipe or a veil on view is now a rise, a
 * fade or a line grown from its edge (`grow`), which the compositor plays.
 */
function acts(b: Beats): FeatureMotion {
  /* Act III: one face, then the next, each let land before the following. */
  const cast = b(2 / 3);
  /* Act IV: a review a step below the one before it. */
  const step = b(2 / 3);
  return {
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
              duration: b(2),
              ease: CURVES.linear,
            },
            scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
          },
          spill: {
            enter: {
              on: "ready",
              from: { opacity: 0 },
              duration: b(8),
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
          stagger: b(1 / 4),
          budget: b(1),
          enter: {
            on: "load",
            from: bloom(18, 1.24),
            duration: b(6),
            cover: b(3),
            ease: CURVES.film,
            cue: { with: "light" },
          },
        },
      },
      logo: {
        enter: {
          on: "load",
          from: bloom(22, 1.08),
          duration: b(6),
          cover: b(3),
          ease: CURVES.film,
          cue: { with: "light" },
        },
      },
      poster: {
        enter: {
          on: "load",
          from: { opacity: 0, y: 20, scale: 0.94 },
          duration: b(4),
          ease: CURVES.film,
          cue: { with: "light" },
        },
      },
      kicker: {
        enter: {
          on: "load",
          from: rack(8, { y: 6 }),
          duration: b(3),
          cover: b(3 / 2),
          ease: CURVES.film,
          cue: { with: "titled", gap: -b(1) },
        },
      },
      // the tagline answers the title, word by word, and is let finish
      tagline: {
        text: {
          by: "word",
          stagger: b(1 / 4),
          budget: b(3 / 2),
          enter: {
            on: "load",
            from: rack(10, { y: 6 }),
            duration: b(3),
            cover: b(3 / 2),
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
          duration: b(3),
          cover: b(3 / 2),
          ease: CURVES.film,
          stagger: b(1 / 4),
          budget: b(1),
          cue: { with: "cut" },
        },
      },
      // then the scores, two beats behind the billing, on the line below
      score: {
        enter: {
          on: "load",
          from: { opacity: 0, y: 8 },
          duration: b(2),
          cover: b(2 / 3),
          ease: CURVES.glide,
          stagger: b(1 / 4),
          budget: b(2 / 3),
          cue: { with: "meta", gap: b(2) },
        },
        slots: {
          reel: {
            enter: {
              on: "load",
              from: { y: "calc(100% - 1lh)" },
              duration: b(3),
              ease: CURVES.snap,
              stagger: b(1 / 4),
              budget: b(2 / 3),
              cue: { with: "score", gap: b(1 / 4) },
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
              duration: b(3 / 2),
              cover: b(2 / 3),
              ease: CURVES.glide,
              stagger: b(1 / 4),
              budget: b(2 / 3),
              cue: { with: "score", gap: b(2) },
            },
          },
          face: {
            enter: {
              on: "load",
              from: rack(6),
              duration: b(4 / 3),
              cover: b(3 / 4),
              ease: CURVES.film,
              stagger: b(1 / 4),
              budget: b(2 / 3),
              cue: { with: "action.control", gap: b(1 / 3) },
            },
          },
        },
      },
      proof: {
        enter: {
          on: "load",
          from: rack(6, { y: 4 }),
          duration: b(2),
          cover: b(1),
          ease: CURVES.film,
          cue: { with: "action.control", gap: b(2) },
        },
        slots: {
          avatar: {
            enter: {
              on: "load",
              from: { opacity: 0, x: 18, scale: 0.7 },
              duration: b(2),
              ease: CURVES.settle,
              stagger: b(1 / 4),
              cue: { with: "proof", gap: b(1 / 4) },
            },
          },
        },
      },
      role: {
        enter: { on: "load", from: rise(10), duration: b(3), ease: CURVES.film, delay: b(1 / 2) },
      },
      link: {
        enter: { on: "load", from: rise(10), duration: b(3), ease: CURVES.film, delay: b(1 / 2) },
        hover: { y: -3, ...spring("touch") },
        rest: { ...spring("touch") },
        press,
      },
      stat: {
        enter: {
          on: "load",
          from: rise(10),
          duration: b(3),
          ease: CURVES.film,
          delay: b(1 / 2),
          stagger: b(1 / 4),
        },
      },
      more: {
        enter: { on: "load", from: rise(10), duration: b(3), ease: CURVES.film, delay: b(1 / 2) },
      },

      /* ── Act II: the tempo drops ──────────────────────────────────── */
      // the synopsis comes up on the opening's last beat, slowly, read
      overview: {
        enter: {
          on: "view",
          from: { opacity: 0, y: 14 },
          duration: b(6),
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
          duration: b(4),
          cover: b(2),
          ease: CURVES.film,
          hold: { with: "overview", gap: b(2) },
        },
      },
      value: {
        enter: {
          on: "view",
          from: rack(8),
          duration: b(4),
          cover: b(2),
          ease: CURVES.film,
          delay: b(1),
          hold: { with: "label" },
        },
        slots: {
          reel: {
            enter: {
              on: "view",
              from: { y: "calc(100% - 1lh)" },
              duration: b(4),
              ease: CURVES.snap,
              delay: b(1),
              hold: { with: "label" },
            },
          },
        },
      },
      line: {
        enter: { on: "view", from: rise(10), duration: b(3), ease: CURVES.glide },
      },
      prose: {
        enter: { on: "view", from: { opacity: 0, y: 10 }, duration: b(4), ease: READ },
      },
      rule: {
        enter: { on: "view", from: grow("left"), duration: b(4), ease: CURVES.film },
      },
      header: {
        text: {
          by: "word",
          mask: true,
          stagger: 0,
          line: b(1 / 4),
          enter: { on: "view", from: { y: "110%" }, duration: b(4), ease: CURVES.glide },
        },
        slots: {
          rule: {
            enter: {
              on: "view",
              from: grow("left"),
              duration: b(6),
              ease: CURVES.film,
              delay: b(1),
            },
          },
          actions: {
            enter: {
              on: "view",
              from: rise(8),
              duration: b(3),
              ease: CURVES.glide,
              delay: b(4 / 3),
            },
          },
        },
      },
      resume: {
        enter: { on: "view", from: rise(12), duration: b(3), ease: CURVES.film },
        slots: {
          rule: {
            enter: { on: "view", from: { opacity: 0 }, duration: b(4), ease: CURVES.film },
          },
        },
      },

      /* ── Act III: crowded and quick ───────────────────────────────── */
      // the cast opens from its lead, each card after the one before
      person: {
        enter: {
          on: "view",
          scene: "cast",
          from: { opacity: 0, y: 24 },
          duration: b(4),
          ease: CURVES.film,
          stagger: cast,
        },
        follow: { of: ["flex-grow"], ...spring("smooth") },
        slots: {
          picture: {
            enter: {
              on: "view",
              scene: "cast",
              from: { scale: 1.18, bright: 0.4 },
              duration: b(6),
              ease: CURVES.film,
              stagger: cast,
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
      // each name three beats after its card, as the card has landed
      credit: {
        enter: {
          on: "view",
          scene: "cast",
          from: rack(6, { y: 4 }),
          duration: b(2),
          cover: b(1),
          ease: CURVES.film,
          stagger: cast,
          cue: { with: "person", gap: b(3) },
        },
      },
      cameo: {
        enter: {
          on: "view",
          scene: "cast",
          from: rack(6, { y: 6 }),
          duration: b(3),
          cover: b(3 / 2),
          ease: CURVES.film,
          stagger: b(1 / 4),
          cue: { with: "person", gap: b(1) },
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
          duration: b(3),
          cover: b(4 / 3),
          ease: CURVES.film,
          stagger: b(1 / 4),
        },
      },
      tile: {
        enter: {
          on: "view",
          scene: "tiles",
          from: deal(28, 2),
          duration: b(4),
          ease: CURVES.glide,
          stagger: b(1 / 4),
        },
      },
      // the stills come up one after another, each picture settling in its frame
      still: {
        enter: {
          on: "view",
          scene: "slides",
          beyond: PAST_ROW,
          from: { opacity: 0 },
          duration: b(3),
          ease: CURVES.film,
          stagger: b(1 / 3),
        },
        slots: {
          image: {
            enter: {
              on: "view",
              scene: "slides",
              beyond: PAST_ROW,
              from: { scale: 1.22 },
              duration: b(6),
              ease: CURVES.film,
              stagger: b(1 / 3),
            },
          },
        },
      },
      name: {
        enter: { on: "view", from: rack(6), duration: b(3), ease: CURVES.film },
      },

      /* ── Act IV: after ────────────────────────────────────────────── */
      // the saga, slowly and in order
      panel: {
        enter: {
          on: "view",
          scene: "saga",
          from: { opacity: 0, scale: 0.96 },
          duration: b(4),
          ease: CURVES.film,
        },
      },
      film: {
        enter: {
          on: "view",
          scene: "saga",
          from: { ...rise(18), scale: 0.96 },
          duration: b(4),
          ease: CURVES.film,
          stagger: b(1 / 2),
          cue: { with: "panel", gap: b(3 / 2) },
        },
      },
      // the neighbours, in one quick sweep
      slide: {
        enter: {
          on: "view",
          scene: "row",
          beyond: PAST_ROW,
          from: deal(32, 1.5),
          duration: b(3),
          ease: CURVES.glide,
          stagger: b(1 / 4),
        },
      },
      // a column of reviews comes down a step at a time, each column its own
      review: {
        enter: {
          on: "view",
          scene: "digest",
          from: { opacity: 0, y: 14 },
          duration: b(4),
          ease: READ,
          stagger: step,
          delay: b(2 / 3),
        },
        slots: {
          avatar: {
            enter: {
              on: "view",
              scene: "digest",
              from: { opacity: 0, x: -12, scale: 0.7 },
              duration: b(2),
              ease: CURVES.settle,
              stagger: step,
              delay: b(4 / 3),
            },
          },
        },
      },
      star: {
        enter: {
          on: "view",
          scene: "digest",
          from: { opacity: 0, x: -6 },
          duration: b(3),
          ease: CURVES.film,
          stagger: step,
          delay: b(5 / 3),
        },
      },
      control: {
        enter: {
          on: "view",
          from: { opacity: 0, scale: 0.94 },
          duration: b(3 / 2),
          cover: b(2 / 3),
          ease: CURVES.glide,
        },
      },
      list: {
        rest: { ...spring("smooth") },
        press,
        enter: { on: "view", from: rise(14), duration: b(4), ease: CURVES.glide },
        slots: {
          poster: {
            enter: {
              on: "view",
              from: {
                x: "calc(var(--i, 0) * -62%)",
                rotate: "calc(var(--i, 0) * -2.5deg)",
              },
              duration: b(4),
              ease: CURVES.glide,
              delay: b(1 / 2),
            },
          },
        },
      },
      awards: {
        enter: { on: "view", from: rise(12), duration: b(3), ease: CURVES.glide },
      },
      meter: {
        enter: { on: "view", from: grow("left"), duration: b(4), ease: CURVES.film },
      },
      laurel: {
        enter: { on: "view", from: rise(10), duration: b(3), ease: CURVES.glide },
      },
      fold: {
        follow: { of: ["grid-template-rows", "opacity"], ...spring("touch") },
      },
      turn: {
        follow: { of: ["transform"], ...spring("touch") },
      },
      readout: {
        enter: { on: "view", from: rise(10), duration: b(3), ease: CURVES.glide },
      },
      tick: {
        enter: { on: "view", from: rise(8), duration: b(3), ease: CURVES.glide },
      },
      bar: {
        enter: { on: "view", from: rise(8), duration: b(4), ease: CURVES.film },
      },
      spine: {
        enter: { on: "view", from: rise(10), duration: b(3), ease: CURVES.glide },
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
          duration: b(3 / 2),
          cover: b(3 / 4),
          ease: CURVES.glide,
          delay: b(4 / 3),
        },
      },
      entry: {
        enter: { on: "view", from: rise(10), duration: b(3), ease: CURVES.glide },
      },
      episode: {
        text: {
          by: "char",
          order: "center",
          stagger: b(1 / 4),
          budget: b(1),
          enter: { on: "view", from: bloom(12, 1.2), duration: b(3), cover: b(4 / 3), ease: CURVES.film },
        },
      },
      airing: {
        enter: { on: "view", from: rack(6), duration: b(2), ease: CURVES.film, delay: b(1 / 2) },
      },
    },
    sections: {
      view: {
        enter: { on: "view", from: rise(10), duration: b(3), ease: CURVES.glide },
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
        enter: { on: "view", from: rise(12), duration: b(3), ease: CURVES.glide },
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
          duration: b(2),
          ease: CURVES.glide,
          delay: b(2),
        },
        hover: { opacity: 1, ...spring("touch") },
        rest: { ...spring("touch") },
        press,
      },
    },
  };
}

const f = beats(FEATURE_BEAT);

/** The film's motion, in its own beats. */
export const FEATURE_MOTION: FeatureMotion = acts(f);

export const FEATURE_OPTIONS = {
  scope: "feature",
  opening: f(1),
  inset: 0.2,
  // a piece without its own stagger waits half a beat behind the one before
  tempo: f(1 / 2),
  patience: f(5 / 2),
  glide: pan("smooth"),

  /*
   * The opening reads from the top down, one line at a time: each starts as
   * the one above it has nearly landed, never while it is still speaking.
   *
   *   light   the picture has found its shape   (screen + ½ beat)
   *   titled  the title is readable              (light + 3 beats)
   *   cut     the tagline has had its say; tempo breaks
   *   rest    the friends have arrived; Act II comes up on this beat
   */
  marks: {
    light: { with: "backdrop.screen", at: 1, gap: f(1 / 2) },
    titled: { with: "light", gap: f(3) },
    cut: { after: "tagline.text", gap: -f(2 / 3) },
    rest: { with: "proof", gap: f(1) },
  },
  // the cast is read a face at a time, not dealt out like cards
  ticks: { cast: f(2 / 3) },
  fans: { label: "center", value: "center" },
  // the poster the hand chose flies into the dock: across first, down after,
  // and it lands at speed's end rather than crawling the last few pixels
  handoff: { duration: f(3), ease: [0.4, 0, 0.12, 1], arc: [0.62, 0, 0.2, 1] },
} as const;

const FEATURE = defineStage({
  ...FEATURE_OPTIONS,
  motion: FEATURE_MOTION,
  parts: PARTS,
  sections: SECTIONS,
});

/*
 * The serial: a series' own page. It reads the film's acts on its own, even
 * pulse and changes its character where a series is not a film. A title card,
 * not a premiere: the name cuts in, read left to right, crisp and short. Then
 * the page keeps time like a run of episodes: every line below lands on an
 * even beat and a half, and the seasons light up one after another.
 */
const s = beats(SERIAL_BEAT);
const EPISODE = s(3 / 2);
const serialActs = acts(s);

export const SERIAL_MOTION: FeatureMotion = {
  ...serialActs,
  parts: {
    ...serialActs.parts,
    // the title card: read in order, racked into focus, short
    title: {
      text: {
        by: "char",
        stagger: s(1 / 4),
        budget: s(1),
        enter: {
          on: "load",
          from: rack(14, { x: -6 }),
          duration: s(4),
          cover: s(2),
          ease: CURVES.glide,
          cue: { with: "light" },
        },
      },
    },
    logo: {
      enter: {
        on: "load",
        from: { ...rack(16), ...wipe("left") },
        duration: s(4),
        cover: s(2),
        ease: CURVES.glide,
        cue: { with: "light" },
      },
    },
    tagline: {
      text: {
        by: "word",
        stagger: s(1 / 4),
        budget: s(3 / 2),
        enter: {
          on: "load",
          from: rack(8, { y: 5 }),
          duration: s(3),
          cover: s(3 / 2),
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
        duration: s(3),
        cover: s(4 / 3),
        ease: CURVES.film,
        stagger: s(1 / 4),
        budget: s(3 / 4),
        cue: { with: "cut" },
      },
    },
    score: {
      enter: {
        on: "load",
        from: { opacity: 0, y: 8 },
        duration: s(3 / 2),
        cover: s(2 / 3),
        ease: CURVES.glide,
        stagger: s(1 / 4),
        budget: s(3 / 4),
        cue: { with: "b1" },
      },
      slots: {
        reel: {
          enter: {
            on: "load",
            from: { y: "calc(100% - 1lh)" },
            duration: s(3),
            ease: CURVES.snap,
            stagger: s(1 / 4),
            budget: s(3 / 4),
            cue: { with: "score", gap: s(1 / 4) },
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
            duration: s(3 / 2),
            cover: s(3 / 4),
            ease: CURVES.glide,
            stagger: s(1 / 4),
            budget: s(2 / 3),
            cue: { with: "b2" },
          },
        },
        face: {
          enter: {
            on: "load",
            from: rack(6),
            duration: s(3 / 2),
            cover: s(3 / 4),
            ease: CURVES.film,
            stagger: s(1 / 4),
            budget: s(2 / 3),
            cue: { with: "action.control", gap: s(1 / 3) },
          },
        },
      },
    },
    overview: {
      enter: {
        on: "view",
        from: { opacity: 0, y: 10 },
        duration: s(6),
        ease: READ,
        hold: { with: "rest" },
      },
    },
    // the seasons, one after another on the page's tick, like a run
    season: {
      enter: {
        on: "view",
        from: { opacity: 0, x: 20 },
        duration: s(3),
        ease: CURVES.glide,
        hold: { with: "overview", gap: s(2) },
      },
      slots: {
        image: {
          enter: {
            on: "view",
            from: { scale: 1.16, bright: 0.5 },
            duration: s(6),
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
        duration: s(3),
        cover: s(4 / 3),
        ease: CURVES.film,
        hold: { with: "season", gap: s(2) },
      },
    },
  },
};

export const SERIAL_OPTIONS = {
  scope: "serial",
  opening: s(1),
  inset: 0.2,
  tempo: s(1 / 3),
  patience: s(3),
  glide: pan("smooth"),

  /*
   *   light   the picture has found its shape   (screen + ⅓ beat)
   *   titled  the title card has cut in          (light + 2 beats)
   *   cut     the tagline has had its say; the beat starts
   *   b1..b2  one even beat and a half a line: billing, scores, controls
   *   rest    the controls have landed
   */
  marks: {
    light: { with: "backdrop.screen", at: 1, gap: s(1 / 3) },
    titled: { with: "light", gap: s(2) },
    cut: { after: "tagline.text", gap: -s(2 / 3) },
    b1: { with: "cut", gap: EPISODE },
    b2: { with: "b1", gap: EPISODE },
    rest: { with: "b2", gap: s(2) },
  },
  ticks: { cast: s(2 / 3) },
  fans: { label: "center", value: "center" },
  handoff: { duration: s(3), ease: [0.4, 0, 0.12, 1], arc: [0.55, 0, 0.2, 1] },
} as const;

const SERIAL = defineStage({
  ...SERIAL_OPTIONS,
  motion: SERIAL_MOTION,
  parts: PARTS,
  sections: SECTIONS,
});

export const FeatureStageRoot = FEATURE.StageRoot;
export const FeatureSection = FEATURE.Section;
export const SerialStageRoot = SERIAL.StageRoot;
