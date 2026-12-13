"use client";

import { createContext, type ReactNode, use, useMemo, useState } from "react";
import type { AmbientPalette } from "@omerdlw/base-framework/ambient";
import { beats } from "@/motion/choreography/beat";
import type { Choreography, Moves } from "@/motion/choreography/choreo";
import { exit, pan, spring } from "@/motion/choreography/pace";
import {
  CURVES,
  bloom,
  deal,
  grow,
  rack,
  rise,
  slide,
} from "@/motion/choreography/shapes";
import { defineStage } from "@/motion/choreography/stage";
import { ambientImage } from "./model";
import { Lean } from "@/motion/effects/lean";

/*
 * The home page: a cinema, then a programme.
 *
 * I.   The opening. The lights go down on a full-bleed picture and come up on
 *      it; then the billing, top to bottom, each line let land before the
 *      next: the eyebrow, the title card (a logo emerges, plain type is set
 *      letter by letter), the facts one at a time, the logline read down, the
 *      two buttons (frames at once, labels racked in), and last the strip of
 *      what is on, each line drawn from its left. A cut of the reel is short:
 *      the copy comes back in about a second.
 * II.  The programme. Below the opening the page is read, not watched: every
 *      chapter's heading is set word by word behind its line and its rule is
 *      drawn under it. Rows are posters dealt in from the side their row
 *      scrolls from; the grid of what to watch rises; a tab change slides the
 *      new set in from the side its tab lies on.
 * III. The canon. The crown lands first, the ranks follow one by one, the
 *      scores tally.
 * IV.  Reviews and the community. A cover opens, its words are read down; the
 *      stacks of lists fan out, the members' faces gather.
 */

/*
 * The home page's pulse: brisker than a film's, a programme turning over.
 * Every entrance is written in its beats.
 */
export const HOME_BEAT = 0.34;
const h = beats(HOME_BEAT);

/** How long the reel holds a picture; reel.tsx cuts on the same time. */
const REEL_HOLD = 8.472;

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

const soft: Moves = {
  leave: { to: { opacity: 0 }, ...exit("snappy") },
};

const cutAway: Moves = {
  leave: { to: { opacity: 0, y: -8 }, ...exit("snappy") },
};

/** A section whose pieces make its entrance; the section only leaves. */
const held: Moves = { leave: soft.leave };

/** Prose is read from the top: a soft edge passes down over its lines. */
const READ: readonly [number, number, number, number] = [0.3, 0.3, 0.3, 1];

/* The row's cards: one, then the next, the row as a whole taking this long. */
const ROW = h(1 / 4);
const ROW_SPREAD = h(2);

const PARTS = [
  "backdrop",
  "eyebrow",
  "headline",
  "copy",
  "actions",
  "logo",
  "meta",
  "picks",
  "greet",
  "heart",
  "pick",
  "stripLine",
  "cutLogo",
  "cutRack",
  "tick",
  "slice",
  "header",
  "live",
  "poster",
  "title",
  "blurb",
  "figure",
  "entry",
  "crown",
  "fan",
  "slide",
  "cover",
  "quote",
  "lead",
  "byline",
  "review",
  "card",
  "rank",
  "list",
  "member",
  "rule",
  "close",
  "finale",
  "tag",
  "pitch",
  "cta",
] as const;

const SECTIONS = [
  "opening",
  "feature",
  "manifesto",
  "library",
  "row",
  "watch",
  "slides",
  "slidesNext",
  "slidesBack",
  "reviews",
  "canon",
  "community",
  "join",
] as const;

type HomePartName = (typeof PARTS)[number];
type HomeScene = (typeof SECTIONS)[number];

export const HOME_MOTION: Choreography<HomePartName, HomeScene> = {
  parts: {
    /* ── Act I: the opening ───────────────────────────────────────── */
    backdrop: {
      scroll: { to: { y: "13%", opacity: 0.236 }, range: ["0px", "100vh"] },
      slots: {
        screen: {
          origin: "center 38%",
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: h(2),
            ease: CURVES.linear,
          },
          scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
        },
        spill: {
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: h(8),
            ease: CURVES.light,
            cue: { after: "backdrop.screen" },
          },
        },
      },
    },
    eyebrow: {
      enter: {
        on: "load",
        from: rack(8, { y: 8 }),
        duration: h(3),
        cover: h(1),
        ease: CURVES.film,
        cue: { with: "light" },
      },
    },
    // a title set in plain type: each letter rises from behind its line
    headline: {
      text: {
        by: "char",
        mask: true,
        stagger: h(1 / 4),
        budget: h(4 / 3),
        enter: {
          on: "load",
          from: { y: "110%" },
          duration: h(3),
          ease: CURVES.glide,
          cue: { with: "eyebrow", gap: h(1) },
        },
      },
    },
    // a title card: out of the dark and out of focus, easing into its place
    logo: {
      enter: {
        on: "load",
        from: bloom(24, 1.14),
        duration: h(6),
        cover: h(3),
        ease: CURVES.film,
        cue: { with: "eyebrow", gap: h(1) },
      },
    },
    // the facts, one at a time, once the title has been read
    meta: {
      enter: {
        on: "load",
        from: rack(6, { y: 4 }),
        duration: h(2),
        cover: h(1),
        ease: CURVES.film,
        stagger: h(1 / 2),
        budget: h(3 / 2),
        cue: { with: "logo", at: 0.6 },
      },
    },
    copy: {
      enter: {
        on: "load",
        from: { opacity: 0, veil: "down", y: 14 },
        duration: h(5),
        ease: READ,
        cue: { after: "meta", gap: -h(1) },
      },
    },
    // the frame is there at once and what it says racks in inside
    actions: {
      slots: {
        control: {
          enter: {
            on: "load",
            from: { opacity: 0, scale: 0.94 },
            duration: h(1),
            cover: h(2 / 3),
            ease: CURVES.glide,
            stagger: h(1 / 4),
            budget: h(1 / 2),
            cue: { with: "copy", at: 0.4 },
          },
        },
        face: {
          enter: {
            on: "load",
            from: rack(6),
            duration: h(2),
            cover: h(1),
            ease: CURVES.film,
            stagger: h(1 / 4),
            budget: h(1 / 2),
            cue: { with: "actions.control", gap: h(1 / 4) },
          },
        },
      },
    },
    // what is on: the numbers rack in and each line is drawn, one by one
    pick: {
      enter: {
        on: "load",
        from: rack(6, { y: 6 }),
        duration: h(2),
        cover: h(1),
        ease: CURVES.film,
        stagger: h(1 / 2),
        budget: h(3 / 2),
        cue: { with: "actions.control", gap: h(1 / 2) },
      },
    },
    stripLine: {
      origin: "left center",
      enter: {
        on: "load",
        from: grow("left"),
        duration: h(3),
        ease: CURVES.film,
        stagger: h(1 / 2),
        budget: h(3 / 2),
        cue: { with: "pick", gap: h(1 / 2) },
      },
    },
    // the line of the picture on show fills over the time the reel holds it
    tick: {
      origin: "left center",
      enter: {
        on: "load",
        from: { scale: [0, 1] },
        duration: REEL_HOLD,
        ease: CURVES.linear,
      },
    },
    greet: {
      enter: {
        on: "load",
        from: rack(6, { y: 6 }),
        duration: h(3),
        cover: h(1),
        ease: CURVES.film,
        cue: { with: "light" },
      },
    },
    // the same copy after a reel cut: short, in view, no waiting
    cutLogo: {
      enter: {
        on: "view",
        from: bloom(14, 1.08),
        duration: h(3),
        cover: h(3 / 2),
        ease: CURVES.film,
      },
    },
    cutRack: {
      enter: {
        on: "view",
        from: rack(8, { y: 8 }),
        duration: h(2),
        cover: h(1),
        ease: CURVES.film,
      },
    },
    // a liked heart pops once as its count comes into view
    heart: {
      enter: {
        on: "view",
        from: { opacity: 0, scale: 0.6 },
        delay: h(1),
        ...spring("snappy"),
      },
    },

    /* ── Act II: the programme ────────────────────────────────────── */
    // a chapter's heading is set word by word behind its line
    title: {
      text: {
        by: "word",
        mask: true,
        stagger: 0,
        line: h(1 / 4),
        enter: {
          on: "view",
          from: { y: "110%" },
          duration: h(3),
          ease: CURVES.glide,
        },
      },
    },
    // its rule is drawn under it, and what it links to racks in last
    rule: {
      origin: "left center",
      enter: {
        on: "view",
        from: grow("left"),
        duration: h(4),
        ease: CURVES.film,
        delay: h(1 / 2),
      },
    },
    header: {
      enter: {
        on: "view",
        from: rack(6),
        duration: h(2),
        cover: h(1),
        ease: CURVES.film,
        delay: h(1),
      },
    },
    blurb: {
      enter: {
        on: "view",
        from: rise(10),
        duration: h(3),
        ease: CURVES.glide,
        delay: h(1),
      },
    },
    live: {
      enter: { on: "view", from: rise(12), duration: h(3), ease: CURVES.glide },
    },
    // posters come in from the side their row scrolls from; a card past the
    // row is already in place when the row is swiped to
    slide: {
      enter: {
        on: "view",
        beyond: "var(--i, 0) + 1 - var(--deal-n, 99)",
        from: slide("right", 40),
        duration: h(4),
        cover: h(2),
        ease: CURVES.glide,
        stagger: ROW,
        budget: ROW_SPREAD,
      },
    },
    // what to watch is a grid: it rises, one poster after the next
    card: {
      ...lift,
      enter: {
        on: "view",
        from: { ...rise(28), scale: 0.96 },
        duration: h(4),
        cover: h(2),
        ease: CURVES.glide,
        stagger: ROW,
        budget: ROW_SPREAD,
      },
    },
    poster: {
      enter: {
        on: "view",
        from: { ...rise(28), scale: 0.96 },
        duration: h(4),
        cover: h(2),
        ease: CURVES.glide,
        stagger: ROW,
        budget: ROW_SPREAD,
      },
    },
    fan: {
      ...lift,
      enter: {
        on: "view",
        from: deal(28, 2),
        duration: h(4),
        cover: h(2),
        ease: CURVES.glide,
        stagger: ROW,
        budget: ROW_SPREAD,
      },
    },
    slice: {
      enter: {
        on: "view",
        from: deal(28, 2),
        duration: h(4),
        cover: h(2),
        ease: CURVES.glide,
        stagger: ROW,
        budget: ROW_SPREAD,
      },
      slots: {
        image: {
          hover: { scale: 1.055, ...spring("smooth") },
          rest: { ...spring("smooth") },
        },
      },
    },

    /* ── Act III: the canon ───────────────────────────────────────── */
    // the crown lands first, the ranks settle under it one by one
    crown: {
      enter: {
        on: "view",
        scene: "canon",
        from: { ...rise(28), scale: 0.92 },
        duration: h(5),
        cover: h(2),
        ease: CURVES.glide,
        delay: h(1 / 2),
      },
    },
    rank: {
      ...nudge,
      enter: {
        on: "view",
        scene: "canon",
        from: rise(12),
        duration: h(3),
        ease: CURVES.glide,
        stagger: h(1 / 3),
        budget: h(2),
        cue: { with: "crown", at: 0.5 },
      },
    },
    figure: {
      enter: {
        on: "view",
        from: rise(12),
        duration: h(3),
        ease: CURVES.glide,
      },
      slots: {
        reel: {
          enter: {
            on: "view",
            from: { y: "calc(100% - 1lh)" },
            duration: h(4),
            ease: CURVES.film,
            stagger: h(1 / 4),
            budget: h(3 / 4),
          },
        },
      },
    },
    entry: {
      ...nudge,
      enter: {
        on: "view",
        from: rise(12),
        duration: h(3),
        ease: CURVES.glide,
        stagger: h(1 / 3),
        budget: h(2),
      },
    },

    /* ── Act IV: reviews and the community ────────────────────────── */
    // a cover opens from its middle, its picture settling back into frame
    cover: {
      enter: {
        on: "view",
        from: { clip: "inset(50% 0 50% 0)" },
        duration: h(4),
        ease: CURVES.film,
      },
      slots: {
        image: {
          enter: {
            on: "view",
            from: { scale: 1.32 },
            duration: h(6),
            ease: CURVES.film,
          },
          hover: { scale: 1.055, ...spring("smooth") },
          rest: { ...spring("smooth") },
        },
      },
    },
    // the lead is read down, then the byline, then the briefs
    lead: {
      enter: {
        on: "view",
        from: { opacity: 0, veil: "down", y: 14 },
        duration: h(5),
        ease: READ,
        delay: h(1),
      },
    },
    byline: {
      enter: {
        on: "view",
        from: rack(6, { y: 4 }),
        duration: h(2),
        cover: h(1),
        ease: CURVES.film,
        delay: h(2),
      },
    },
    review: {
      ...lift,
      enter: {
        on: "view",
        from: rise(12),
        duration: h(3),
        ease: CURVES.glide,
        stagger: h(1 / 3),
        budget: h(2),
      },
    },
    // stacks of lists fan out, each poster by its own --i; faces gather
    list: {
      hover: { opacity: 0.8, ...spring("touch") },
      rest: { ...spring("smooth") },
      press,
      enter: {
        on: "view",
        from: rise(12),
        duration: h(3),
        ease: CURVES.glide,
        stagger: h(1 / 3),
        budget: h(2),
      },
      slots: {
        poster: {
          enter: {
            on: "view",
            from: {
              x: "calc(var(--i, 0) * -62%)",
              rotate: "calc(var(--i, 0) * -2.5deg)",
            },
            duration: h(4),
            ease: CURVES.settle,
            delay: h(1 / 2),
          },
        },
      },
    },
    member: {
      ...lift,
      enter: {
        on: "view",
        from: rise(12),
        duration: h(3),
        ease: CURVES.glide,
        stagger: h(1 / 4),
        budget: h(2),
      },
      slots: {
        avatar: {
          enter: {
            on: "view",
            from: { opacity: 0, x: -14, scale: 0.6 },
            duration: h(2),
            ease: CURVES.settle,
            delay: h(1 / 2),
            stagger: h(1 / 4),
            budget: h(1),
          },
        },
      },
    },

    /* ── The guest's pages ────────────────────────────────────────── */
    tag: {
      enter: { on: "view", from: rise(12), duration: h(3), ease: CURVES.glide },
    },
    finale: {
      enter: { on: "view", from: rise(12), duration: h(3), ease: CURVES.glide },
    },
    pitch: {
      enter: { on: "view", from: rise(12), duration: h(3), ease: CURVES.glide },
    },
    cta: {
      enter: {
        on: "view",
        from: { opacity: 0, scale: 0.94 },
        duration: h(1),
        cover: h(2 / 3),
        ease: CURVES.glide,
        delay: h(1),
      },
    },
  },
  sections: {
    opening: {
      scroll: { to: { y: -89, opacity: 0 }, range: ["5vh", "80vh"] },
    },
    feature: cutAway,
    manifesto: held,
    library: held,
    row: held,
    watch: held,
    reviews: held,
    canon: held,
    community: held,
    join: held,
    slides: {
      ...soft,
      enter: { on: "view", from: rise(12), duration: h(3), ease: CURVES.glide },
    },
    // a tab change slides the new set in from the side the tab lies on
    slidesNext: {
      leave: { to: { opacity: 0, x: -20 }, ...exit("snappy") },
      enter: {
        on: "view",
        from: slide("right", 28),
        duration: h(3),
        ease: CURVES.glide,
      },
    },
    slidesBack: {
      leave: { to: { opacity: 0, x: 20 }, ...exit("snappy") },
      enter: {
        on: "view",
        from: slide("left", 28),
        duration: h(3),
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
        from: rise(12),
        duration: h(3),
        ease: CURVES.glide,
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
        duration: h(3 / 2),
        ease: CURVES.glide,
        delay: h(2),
      },
      hover: { opacity: 1, ...spring("touch") },
      rest: { ...spring("touch") },
      press,
    },
  },
};

const HOME = defineStage({
  scope: "home",
  opening: h(2 / 3),
  inset: 0.2,
  tempo: h(1 / 3),
  patience: h(2),
  glide: pan("smooth"),

  /*
   * The billing reads from the top down, each line let land before the next:
   *
   *   light  the picture is up (screen + ½ beat), the eyebrow racks in on it
   */
  marks: {
    light: { with: "backdrop.screen", at: 1, gap: h(1 / 2) },
  },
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
