"use client";

import { beats } from "@/motion/choreography/beat";
import type { Choreography, Moves } from "@/motion/choreography/choreo";
import { exit, pan, spring } from "@/motion/choreography/pace";
import {
  bloom,
  CURVES,
  deal,
  grow,
  rack,
  rise,
  veil,
} from "@/motion/choreography/shapes";
import { defineStage } from "@/motion/choreography/stage";

/*
 * A member's page: a card on the table, then their shelves, thumbed through.
 *
 * I.   The card. The picture behind comes up quickly, a room with the lights
 *      already on, and the tabs are there with it: this is a page you work
 *      in. The face comes into focus in its circle, a breath too close; the
 *      name is set from its middle out, each letter coming sharp; the handle
 *      and the date they joined follow, then the bio is uncovered. The figures
 *      come up one after another, their digits running to themselves.
 * II.  The shelves. Every heading rises word by word and its rule grows from
 *      the left. The four favourites are pinned from the middle out, each
 *      turning into its place; posters come up in rows, the way a shelf is
 *      read; lists are set down like stacks.
 * III. What they wrote and did. Reviews come up at a reading pace and their
 *      stars follow; the rating chart grows from its foot, half a star to
 *      five; the diary's month comes up and its entries are written in from
 *      the left; a week of activity rises, its rows following.
 *
 * Below the card only transform and opacity move, so scrolling stays on the
 * compositor (docs/design/06-motion.md, 6.15).
 */

const press = { scale: 0.96, ...spring("touch") };
const leaves: Moves["leave"] = { to: { opacity: 0 }, ...exit("snappy") };

/** A camera move that ends without being seen to end. */
const READ: readonly [number, number, number, number] = [0.3, 0.3, 0.3, 1];

/*
 * The member's pulse: lighter than a film's or a life's, the pace of a hand
 * going along a shelf. Every entrance is written in its beats.
 */
export const ACCOUNT_BEAT = 0.32;
const a = beats(ACCOUNT_BEAT);

/* Act I: one figure, then the next. */
const COUNT = a(1 / 4);
/* Act II: one poster in a row, then the next. */
const SHELF = a(1 / 4);
/* Act III: the rating chart grows in this long, half a star to five. */
const SPREAD = a(5 / 2);

/** A section whose pieces make its entrance only comes up quietly. */
const quiet: Moves = {
  enter: {
    on: "view",
    from: { opacity: 0 },
    duration: a(2),
    ease: CURVES.glide,
  },
  leave: leaves,
};

/** A control: its frame is there at once, full size from just under it. */
const control = {
  from: { opacity: 0, scale: 0.94 },
  duration: a(2),
  cover: a(1),
  ease: CURVES.glide,
} as const;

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
    /* ── Act I: the card ──────────────────────────────────────────── */
    // the lights are already on: the picture comes up quickly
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
            duration: a(8),
            ease: CURVES.light,
            cue: { after: "backdrop.screen" },
          },
        },
      },
    },
    // the tabs are controls, there as soon as the room is lit
    tabs: {
      enter: { on: "load", ...control, cue: { with: "light" } },
    },
    // the face comes into focus in its circle, a breath too close
    avatar: {
      enter: {
        on: "load",
        from: bloom(12, 1.08),
        duration: a(4),
        cover: a(2),
        ease: CURVES.film,
        cue: { with: "light" },
      },
    },
    // the name is set from its middle out, each letter coming sharp
    name: {
      text: {
        by: "char",
        order: "center",
        stagger: a(1 / 4),
        budget: a(3 / 2),
        enter: {
          on: "load",
          from: rack(10, { scale: 1.16 }),
          duration: a(3),
          cover: a(3 / 2),
          ease: CURVES.film,
          cue: { with: "seen" },
        },
      },
    },
    // the handle and the date they joined, once the name can be read
    line: {
      enter: {
        on: "load",
        from: rack(6, { x: -6 }),
        duration: a(2),
        cover: a(1),
        ease: CURVES.film,
        cue: { with: "named" },
      },
    },
    // the bio is uncovered from the top, a note under the name
    bio: {
      enter: {
        on: "load",
        from: { ...veil("down"), y: 10 },
        duration: a(4),
        ease: READ,
        cue: { with: "line", gap: a(1) },
      },
    },
    // the figures come up one after another and count to themselves
    stat: {
      enter: {
        on: "load",
        from: rise(8),
        duration: a(2),
        cover: a(2 / 3),
        ease: CURVES.glide,
        stagger: COUNT,
        budget: a(5 / 4),
        cue: { with: "counted" },
      },
      slots: {
        reel: {
          enter: {
            on: "load",
            from: { y: "calc(100% - 1lh)" },
            duration: a(4),
            ease: CURVES.snap,
            stagger: COUNT,
            budget: a(5 / 4),
            cue: { with: "stat", gap: a(1 / 4) },
          },
        },
      },
      press,
    },

    /* ── Every heading ────────────────────────────────────────────── */
    // a plain one only comes up; a spoken one rises word by word
    header: {
      enter: {
        on: "view",
        from: { opacity: 0 },
        duration: a(2),
        ease: CURVES.glide,
      },
      text: {
        by: "word",
        mask: true,
        stagger: 0,
        line: a(1 / 4),
        enter: {
          on: "view",
          from: { y: "110%" },
          duration: a(3),
          ease: CURVES.glide,
        },
      },
      slots: {
        rule: {
          enter: {
            on: "view",
            from: grow("left"),
            duration: a(4),
            ease: CURVES.film,
            delay: a(1 / 2),
          },
        },
        actions: {
          enter: {
            on: "view",
            from: rise(6),
            duration: a(2),
            cover: a(1),
            ease: CURVES.glide,
            delay: a(1),
          },
        },
        reel: {
          enter: {
            on: "view",
            from: { y: "calc(100% - 1lh)" },
            duration: a(4),
            ease: CURVES.snap,
            delay: a(1),
          },
        },
      },
    },
    heading: {
      enter: { on: "view", from: rise(8), duration: a(2), ease: CURVES.glide },
    },
    filters: {
      enter: { on: "view", ...control },
    },

    /* ── Act II: the shelves ──────────────────────────────────────── */
    // the four favourites are pinned from the middle out, turning into place
    favorite: {
      enter: {
        on: "view",
        from: { ...deal(0, 3), y: 28, scale: 0.96 },
        duration: a(4),
        cover: a(2),
        ease: CURVES.film,
        stagger: a(1 / 3),
        delay: a(1 / 2),
      },
    },
    // posters come up in rows, the way a shelf is read
    tile: {
      enter: {
        on: "view",
        from: { ...rise(16), scale: 0.98 },
        duration: a(3),
        cover: a(1),
        ease: CURVES.glide,
        stagger: SHELF,
      },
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
    // a list is set down like a stack
    list: {
      enter: {
        on: "view",
        from: { ...rise(20), scale: 0.97 },
        duration: a(3),
        cover: a(1),
        ease: CURVES.film,
        stagger: SHELF,
      },
    },
    // a card past its row is already in place when the row is swiped to
    slide: {
      enter: {
        on: "view",
        beyond: "var(--i, 0) + 1 - var(--deal-n, 99)",
        from: { opacity: 0, x: 48 },
        duration: a(3),
        cover: a(4 / 3),
        ease: CURVES.glide,
        stagger: SHELF,
      },
    },

    /* ── Act III: what they wrote and did ─────────────────────────── */
    // a review comes up at a reading pace
    review: {
      enter: {
        on: "view",
        from: { opacity: 0, y: 14 },
        duration: a(4),
        ease: READ,
      },
    },
    // its stars follow, coming in from the first
    star: {
      enter: {
        on: "view",
        from: { opacity: 0, x: -8 },
        duration: a(2),
        cover: a(1),
        ease: CURVES.glide,
        delay: a(1),
      },
    },
    spread: {
      enter: { on: "view", from: rise(10), duration: a(3), ease: CURVES.glide },
    },
    // the rating chart grows from its foot, half a star to five
    bar: {
      enter: {
        on: "view",
        along: "section",
        from: grow("bottom"),
        duration: a(2),
        ease: CURVES.glide,
        stagger: a(1 / 4),
        budget: SPREAD,
        delay: a(1),
      },
    },
    // the diary's month comes up, its entries written in from the left
    calendar: {
      enter: {
        on: "view",
        from: { ...rise(8), scale: 0.98 },
        duration: a(3),
        ease: CURVES.glide,
      },
    },
    entry: {
      enter: {
        on: "view",
        from: { opacity: 0, x: -12 },
        duration: a(3),
        cover: a(1),
        ease: CURVES.glide,
      },
    },
    // a week of activity rises; its rows follow one under the other
    week: {
      enter: { on: "view", from: rise(12), duration: a(3), ease: CURVES.glide },
    },
    row: {
      enter: {
        on: "view",
        from: { opacity: 0, x: -8 },
        duration: a(2),
        cover: a(1),
        ease: CURVES.glide,
      },
    },
    section: {
      enter: { on: "view", from: rise(12), duration: a(3), ease: CURVES.glide },
    },
  },
  sections: {
    stats: quiet,
    activity: quiet,
    favorites: quiet,
    recent: quiet,
    watchlist: quiet,
    reviews: quiet,
    lists: quiet,
    diary: quiet,
    watched: quiet,
    likes: quiet,
    series: quiet,
    comments: quiet,
    list: quiet,
    ratings: quiet,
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
      enter: {
        on: "view",
        along: "section",
        from: { opacity: 0 },
        duration: a(3 / 2),
        ease: CURVES.glide,
        delay: a(2),
      },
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

  /*
   * The card reads from the face out:
   *
   *   light    the room is lit; the tabs and the face begin   (screen at ½)
   *   seen     the face is near enough to name                (avatar + 1 beat)
   *   named    the name can be read; the handle follows        (name + 2 beats)
   *   counted  the handle is told; the figures begin           (line + 2 beats)
   */
  marks: {
    light: { with: "backdrop.screen", at: 1 / 2 },
    seen: { with: "avatar", gap: a(1) },
    named: { with: "name.text", gap: a(2) },
    counted: { with: "line", gap: a(2) },
  },
  // the favourites are pinned from the middle of their row out
  fans: { favorite: "center" },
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
