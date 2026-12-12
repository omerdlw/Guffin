"use client";

import type { ReactNode } from "react";
import type { Choreography, Moves } from "@/motion/choreography/choreo";
import { exit, pan, spring } from "@/motion/choreography/pace";
import {
  CURVES,
  dark,
  grow,
  rack,
  rise,
  veil,
  wipe,
} from "@/motion/choreography/shapes";
import { defineStage } from "@/motion/choreography/stage";

/*
 * A person's page: a life, read in the order it was lived.
 *
 * I.   The sitting. The picture behind comes up low and slow; it is a room,
 *      not a premiere. The portrait develops in it like a print in the tray,
 *      dark and grey, then its own light and colour. Once the face can be
 *      read, the name is set letter by letter, from the left, each rising
 *      from behind its line. The life follows in its own order (what they
 *      do, when they lived, where, how long), one fact at a time and
 *      unhurried. Then the figures count up, one after another, and the
 *      profiles come quickly at the end, as controls do.
 * II.  The career. Its baseline is drawn first; then the films rise from it
 *      in the order they were made, the whole career in one even sweep; the
 *      decades settle under it, and the film best known is read out last.
 * III. Known for. Four posters set in a zigzag: each comes from the side of
 *      its own place, the high ones up from below, the low ones down from
 *      above, and they meet in the line.
 * IV.  The life in words: the biography is uncovered from the top, slowly;
 *      the other names follow it.
 * V.   The archive. The periods of the career run in from the right, the way
 *      time goes; the portraits develop as the first one did, from the middle
 *      of the sheet out; the awards come calmly.
 */

const press = { scale: 0.96, ...spring("touch") };
const leaves: Moves["leave"] = { to: { opacity: 0 }, ...exit("snappy") };

/** A section whose pieces make its entrance; the section only leaves. */
const held: Moves = { leave: leaves };

/** A camera move that ends without being seen to end. */
const READ: readonly [number, number, number, number] = [0.3, 0.3, 0.3, 1];

/* Act I: one fact of a life, then the next, each given its moment. */
const LIFE = 0.16;
/* Act I: one figure, then the next. */
const COUNT = 0.12;
/* Act II: the whole career rises in this long, however many films it holds. */
const CAREER = 1.4;
/* Act III: one poster, then the next. */
const KNOWN = 0.14;
/* Act V: the prints develop this far apart. */
const PRINT = 0.11;

const PARTS = [
  "backdrop",
  "portrait",
  "name",
  "life",
  "link",
  "stat",
  "header",
  "strip",
  "readout",
  "legend",
  "role",
  "prose",
  "more",
  "alias",
  "slide",
  "print",
  "tally",
  "awards",
  "meter",
  "laurel",
  "fold",
  "turn",
  "trace",
] as const;

const SECTIONS = [
  "strip",
  "signature",
  "biography",
  "chapter",
  "honours",
  "sheet",
] as const;

type PersonPartName = (typeof PARTS)[number];
type PersonScene = (typeof SECTIONS)[number];

/** Act II plays from where the opening rests: on a tall screen, after it. */
const AFTER_OPENING = { with: "rest" } as const;

const MOTION: Choreography<PersonPartName, PersonScene> = {
  parts: {
    /* ── Act I: the sitting ───────────────────────────────────────── */
    // a room, not a premiere: the light comes up low and takes its time
    backdrop: {
      scroll: { to: { y: "13%" }, range: ["0px", "100vh"] },
      slots: {
        screen: {
          origin: "center 38%",
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: 0.8,
            ease: CURVES.linear,
          },
          scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
        },
        spill: {
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: 3.4,
            ease: CURVES.light,
            cue: { after: "backdrop.screen" },
          },
        },
      },
    },
    // the print develops: grey and dark, a breath too close, then itself
    portrait: {
      enter: {
        on: "load",
        from: { opacity: 0, ...dark(0.12, 0), scale: 1.06 },
        duration: 2.4,
        cover: 0.9,
        ease: CURVES.light,
        cue: { with: "light", gap: -0.35 },
      },
    },
    // the name is set from the left, each letter rising behind its line
    name: {
      text: {
        by: "char",
        mask: true,
        stagger: 0.045,
        budget: 0.55,
        enter: {
          on: "load",
          from: { y: "110%" },
          duration: 1.3,
          ease: CURVES.glide,
          cue: { with: "sat" },
        },
      },
    },
    // the life, in its order, one fact at a time
    life: {
      enter: {
        on: "load",
        from: rack(8, { x: -8 }),
        duration: 1,
        cover: 0.5,
        ease: CURVES.film,
        stagger: LIFE,
        budget: LIFE * 3,
        cue: { with: "named" },
      },
    },
    // the figures come up one after another and count to themselves
    stat: {
      enter: {
        on: "load",
        from: rise(8),
        duration: 0.7,
        cover: 0.3,
        ease: CURVES.glide,
        stagger: COUNT,
        budget: COUNT * 3,
        cue: { with: "counted" },
      },
      slots: {
        reel: {
          enter: {
            on: "load",
            from: { y: "calc(100% - 1lh)" },
            duration: 1.5,
            ease: CURVES.snap,
            stagger: COUNT,
            budget: COUNT * 3,
            cue: { with: "stat", gap: 0.08 },
          },
        },
      },
    },
    // the profiles are controls: the frame is there at once, quick
    link: {
      enter: {
        on: "load",
        from: { opacity: 0, scale: 0.94 },
        duration: 0.5,
        cover: 0.25,
        ease: CURVES.glide,
        stagger: 0.05,
        budget: 0.25,
        cue: { with: "stat", at: 0.55 },
      },
      hover: { y: -3, ...spring("touch") },
      rest: { ...spring("touch") },
      press,
      slots: {
        icon: {
          enter: {
            on: "load",
            from: rack(6),
            duration: 0.45,
            cover: 0.25,
            ease: CURVES.film,
            stagger: 0.05,
            budget: 0.25,
            cue: { with: "link", gap: 0.1 },
          },
        },
      },
    },

    /* ── Every section's heading ──────────────────────────────────── */
    header: {
      text: {
        by: "word",
        mask: true,
        stagger: 0,
        line: 0.08,
        enter: {
          on: "view",
          from: { y: "110%" },
          duration: 1.2,
          ease: CURVES.glide,
        },
      },
      slots: {
        rule: {
          enter: {
            on: "view",
            from: wipe("left"),
            duration: 1.8,
            ease: CURVES.film,
            delay: 0.2,
          },
        },
        actions: {
          enter: {
            on: "view",
            from: rack(6),
            duration: 0.8,
            cover: 0.4,
            ease: CURVES.film,
            delay: 0.4,
          },
        },
      },
    },

    /* ── Act II: the career ───────────────────────────────────────── */
    // the baseline first, drawn from the first year
    strip: {
      slots: {
        rule: {
          enter: {
            on: "view",
            along: "section",
            from: grow("left"),
            duration: 1.2,
            ease: CURVES.film,
            hold: AFTER_OPENING,
          },
        },
        // then every film rises from it in the order it was made
        bar: {
          enter: {
            on: "view",
            along: "section",
            from: grow("bottom"),
            duration: 0.9,
            ease: CURVES.glide,
            stagger: 0.04,
            budget: CAREER,
            delay: 0.4,
            hold: AFTER_OPENING,
          },
        },
      },
    },
    // the decades settle under the films as the sweep passes them
    legend: {
      enter: {
        on: "view",
        along: "section",
        from: rack(4, { y: -4 }),
        duration: 1,
        cover: 0.5,
        ease: CURVES.film,
        delay: 1.1,
        hold: AFTER_OPENING,
      },
    },
    // and the film they are known for is read out last
    readout: {
      enter: {
        on: "view",
        along: "section",
        from: rack(8, { y: 6 }),
        duration: 1.1,
        cover: 0.5,
        ease: CURVES.film,
        delay: 2,
        hold: AFTER_OPENING,
      },
    },

    /* ── Act III: known for ───────────────────────────────────────── */
    // even places sit high and come up from below; odd ones sit low and come
    // down from above; they meet in the zigzag
    role: {
      enter: {
        on: "view",
        scene: "signature",
        from: {
          opacity: 0,
          y: "calc((mod(var(--i, 0), 2) * 2 - 1) * -44px)",
          scale: 0.96,
        },
        duration: 1.6,
        cover: 0.8,
        ease: CURVES.film,
        stagger: KNOWN,
        delay: 0.3,
      },
      slots: {
        image: {
          enter: {
            on: "view",
            scene: "signature",
            from: { scale: 1.18 },
            duration: 2.2,
            ease: CURVES.film,
            stagger: KNOWN,
            delay: 0.3,
          },
        },
      },
    },

    /* ── Act IV: the life in words ────────────────────────────────── */
    prose: {
      enter: {
        on: "view",
        scene: "biography",
        from: { ...veil("down"), y: 10 },
        duration: 2.4,
        ease: READ,
        delay: 0.2,
      },
    },
    alias: {
      enter: {
        on: "view",
        scene: "biography",
        from: rack(6, { y: 4 }),
        duration: 1,
        cover: 0.5,
        ease: CURVES.film,
        cue: { with: "prose", at: 0.6 },
      },
    },
    more: {
      enter: {
        on: "view",
        from: { opacity: 0, scale: 0.94 },
        duration: 0.5,
        cover: 0.25,
        ease: CURVES.glide,
        delay: 0.45,
      },
    },

    /* ── Act V: the archive ───────────────────────────────────────── */
    // the periods run in from the right, the way time goes
    slide: {
      enter: {
        on: "view",
        scene: "chapter",
        // a card past the row is already in place when the row is swiped to
        beyond: "var(--i, 0) + 1 - var(--deal-n, 99)",
        from: { opacity: 0, x: 48 },
        duration: 1.3,
        cover: 0.6,
        ease: CURVES.glide,
        stagger: 0.07,
        delay: 0.25,
      },
    },
    // the portraits develop as the first one did, from the sheet's middle
    print: {
      enter: {
        on: "view",
        from: { opacity: 0, ...dark(0.12, 0), scale: 0.97 },
        duration: 1.9,
        cover: 0.7,
        ease: CURVES.light,
        delay: 0.3,
      },
    },
    tally: {
      enter: {
        on: "view",
        from: rack(6),
        duration: 0.8,
        cover: 0.4,
        ease: CURVES.film,
        delay: 0.4,
      },
    },
    awards: {
      enter: { on: "view", from: rise(14), duration: 1.4, ease: CURVES.glide },
    },
    meter: {
      enter: {
        on: "view",
        from: wipe("left"),
        duration: 1.6,
        ease: CURVES.film,
      },
    },
    laurel: {
      enter: { on: "view", from: rise(10), duration: 1.3, ease: CURVES.glide },
    },

    /* ── Touch ────────────────────────────────────────────────────── */
    fold: {
      follow: { of: ["grid-template-rows", "opacity"], ...spring("touch") },
    },
    turn: {
      follow: { of: ["transform"], ...spring("touch") },
    },
    trace: {
      follow: {
        of: ["translate", "width", "height", "opacity"],
        ...spring("touch"),
      },
    },
  },
  sections: {
    strip: held,
    signature: held,
    biography: held,
    chapter: held,
    honours: held,
    sheet: held,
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
        delay: 0.9,
      },
      hover: { opacity: 1, ...spring("touch") },
      rest: { ...spring("touch") },
      press,
    },
  },
};

const PERSON = defineStage({
  scope: "person",
  opening: 0.3,
  inset: 0.2,
  tempo: 0.14,
  patience: 0.85,
  glide: pan("smooth"),

  /*
   * The sitting reads from the top down, each line let land before the next:
   *
   *   light    the room's light is up                     ~0.9s
   *   sat      the face can be read                        ~2s
   *   named    the name is set                             ~3s
   *   counted  the life has been told; the figures begin
   *   rest     the profiles are there; the career begins
   */
  marks: {
    light: { with: "backdrop.screen", at: 1, gap: 0.1 },
    sat: { with: "portrait", at: 0.42 },
    named: { after: "name.text", gap: -0.55 },
    counted: { after: "life", gap: -0.5 },
    rest: { with: "link", at: 0.7 },
  },
  // the portraits on the sheet are laid out from its middle
  fans: { print: "center" },
  ticks: { sheet: PRINT },
  // the face the hand chose, held up round, is set down in the dock gently:
  // slower than a poster's flight, and it sinks late, like a print laid down
  handoff: { duration: 1.2, ease: [0.32, 0, 0.1, 1], arc: [0.7, 0, 0.24, 1] },
  motion: MOTION,
  parts: PARTS,
  sections: SECTIONS,
});

export const PersonPart = PERSON.Part;
export const PersonSection = PERSON.Section;
export const PersonHeader = PERSON.Header;
export const PersonText = PERSON.Text;

export function PersonStage({ children }: { children: ReactNode }) {
  return <PERSON.StageRoot lightLinger={0}>{children}</PERSON.StageRoot>;
}
