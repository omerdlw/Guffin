"use client";

import { beats, pulse } from "@/motion/choreography/beat";
import type { Choreography, Moves } from "@/motion/choreography/choreo";
import { exit, pan, spring } from "@/motion/choreography/pace";
import { CURVES } from "@/motion/choreography/shapes";
import { defineStage } from "@/motion/choreography/stage";

/*
 * A member's page: a working page, so it keeps to the plainest motion on the
 * site, and it is written on one rule: a block is the unit.
 *
 * I.   The card (on load). The picture comes up quickly and the tabs are
 *      there with it. Then, top down, each a half beat after the last: the
 *      face, the name, the handle and the date they joined, the bio, the
 *      figures. Every one is the same fade with a little lift.
 * II.  The blocks (in view). Everything under the card is a section: the
 *      favourites, the year, what was watched, the watchlist, the reviews,
 *      the lists, and every tab's own page. A section comes in once, as a
 *      whole, with the same fade and the same lift, when it is scrolled to;
 *      blocks that arrive together follow one another a step apart. What is
 *      inside a block (a poster, a row, a review, a week of the calendar,
 *      the chart) does not move on its own: it arrives with its block, so
 *      nothing in one block waits for, or races, anything in another, and
 *      nothing is ever faded twice.
 *
 * Below the card only transform and opacity move, so scrolling stays on the
 * compositor (docs/design/06-motion.md, 6.15).
 */

const press = { scale: 0.96, ...spring("touch") };
const leaves: Moves["leave"] = { to: { opacity: 0 }, ...exit("snappy") };

/*
 * The member's pulse: the lightest of the pages, the pace of a hand going
 * along a shelf. It is the page's character times the site's TEMPO.
 */
export const ACCOUNT_BEAT = pulse("account");
const a = beats(ACCOUNT_BEAT);

/* One figure, then the next. */
const STEP = a(1 / 4);

/** The one entrance: a fade with a little lift. */
const FADE = {
  from: { opacity: 0, y: 12 },
  duration: a(2),
  cover: a(1),
  ease: CURVES.glide,
} as const;

/** What arrives with the card, as the opening goes. */
const OPENING = { on: "load", ...FADE } as const;

/** A block comes in once, whole, when it is scrolled to. */
const block: Moves = {
  enter: { on: "view", ...FADE },
  leave: leaves,
};

/** A block inside a block rides its parent: it only leaves. */
const held: Moves = { leave: leaves };

const PARTS = [
  "avatar",
  "name",
  "line",
  "bio",
  "section",
  "review",
  "star",
  "list",
  "tile",
  "header",
  "filters",
  "favorite",
  "stat",
  "week",
  "row",
  "calendar",
  "spread",
  "tabs",
  "backdrop",
  "entry",
  "heading",
  "bar",
  "slide",
] as const;

const SECTIONS = [
  "stats",
  "activity",
  "favorites",
  "recent",
  "watchlist",
  "reviews",
  "lists",
  "diary",
  "watched",
  "likes",
  "series",
  "comments",
  "list",
  "ratings",
] as const;

type AccountPartName = (typeof PARTS)[number];
type AccountScene = (typeof SECTIONS)[number];

export const ACCOUNT_MOTION: Choreography<AccountPartName, AccountScene> = {
  parts: {
    /* ── I. The card ──────────────────────────────────────────────── */
    backdrop: {
      scroll: { to: { y: "13%" }, range: ["0px", "100vh"] },
      slots: {
        screen: {
          origin: "center 38%",
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: a(2),
            ease: CURVES.linear,
          },
          scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
        },
        spill: {
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: a(4),
            ease: CURVES.light,
            cue: { after: "backdrop.screen" },
          },
        },
      },
    },
    tabs: { enter: { ...OPENING, cue: { with: "light" } } },
    avatar: { enter: { ...OPENING, cue: { with: "light" } } },
    name: { enter: { ...OPENING, cue: { with: "avatar", gap: a(1 / 2) } } },
    line: { enter: { ...OPENING, cue: { with: "name", gap: a(1 / 2) } } },
    bio: { enter: { ...OPENING, cue: { with: "line", gap: a(1 / 2) } } },
    stat: {
      enter: { ...OPENING, stagger: STEP, cue: { with: "bio", gap: a(1 / 2) } },
      press,
    },

    /* ── II. The blocks: only what answers a hand moves inside them ── */
    tile: {
      hover: { scale: 1.015, ...spring("touch") },
      rest: { ...spring("smooth") },
      slots: {
        actions: {
          hover: {
            y: "calc(100% - 3.5rem + 0.25rem + 3px)",
            ...spring("snappy"),
          },
          rest: { ...spring("touch") },
        },
      },
    },
  },
  sections: {
    stats: block,
    activity: block,
    favorites: block,
    recent: block,
    watchlist: block,
    reviews: block,
    lists: block,
    diary: block,
    watched: block,
    likes: block,
    series: block,
    ratings: block,
    list: block,
    // a list's comments are part of the list's own page
    comments: held,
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
    arrow: {
      hover: { opacity: 1, ...spring("touch") },
      rest: { ...spring("touch") },
      press,
    },
  },
};

export const ACCOUNT_OPTIONS = {
  scope: "account",
  // the shelves below wait only a moment for the card: it is a page to use
  opening: a(1 / 3),
  inset: 0.2,
  tempo: a(1 / 3),
  patience: a(2),
  glide: pan("smooth"),

  /* The room is lit, and the tabs and the face begin on it. */
  marks: {
    light: { with: "backdrop.screen", at: 1 / 2 },
  },
} as const;

const ACCOUNT = defineStage({
  ...ACCOUNT_OPTIONS,
  motion: ACCOUNT_MOTION,
  parts: PARTS,
  sections: SECTIONS,
});

export const AccountStageRoot = ACCOUNT.StageRoot;
export const AccountPart = ACCOUNT.Part;
export const AccountText = ACCOUNT.Text;
export const AccountHeader = ACCOUNT.Header;
