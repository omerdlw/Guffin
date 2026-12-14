"use client";

import type { ReactNode } from "react";
import { beats, pulse } from "@/motion/choreography/beat";
import type { Choreography, Moves } from "@/motion/choreography/choreo";
import { exit, pan, spring } from "@/motion/choreography/pace";
import { CURVES, dark, grow, rack, rise, slide } from "@/motion/choreography/shapes";
import { shelves } from "@/motion/choreography/shelf";
import { defineStage } from "@/motion/choreography/stage";
import { Grain } from "@/motion/effects/grain";
import { Z_INDEX } from "@/design/tokens";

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
 * IV.  The life in words: the biography comes up slowly, a page being read;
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

/*
 * The person's pulse: calmer than a film's, a life told at the pace of a
 * sitting. Every entrance is written in its beats.
 */
export const PERSON_BEAT = pulse("person");
const p = beats(PERSON_BEAT);

/* Act I: one fact of a life, then the next, each given its moment. */
const LIFE = p(1 / 3);
/* Act I: one figure, then the next. */
const COUNT = p(1 / 4);
/* Act II: the whole career rises in this long, however many films it holds. */
const CAREER = p(10 / 3);
/* Act III: one poster, then the next. */
const KNOWN = p(1 / 3);
/* Act V: the prints develop this far apart. */
const PRINT = p(1 / 4);

/*
 * Every list on the page comes in the way every list on the site does
 * (motion/choreography/shelf.ts), in this page's own beat: a card or a line
 * takes two and a half, neighbours a quarter apart, and what follows a
 * heading waits one beat for it to be said.
 */
const S = shelves({
  item: p(5 / 2),
  anchor: p(7 / 2),
  step: p(1 / 4),
  budget: p(5 / 2),
  hand: p(1),
  cover: p(1),
  travel: 40,
  lift: 20,
});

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
  "tile",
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

export const PERSON_MOTION: Choreography<PersonPartName, PersonScene> = {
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
            duration: p(2),
            ease: CURVES.linear,
          },
          scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
        },
        spill: {
          enter: {
            on: "ready",
            from: { opacity: 0 },
            duration: p(8),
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
        duration: p(6),
        cover: p(2),
        ease: CURVES.light,
        cue: { with: "light", gap: -p(1) },
      },
    },
    // the name is set from the left, each letter rising behind its line
    name: {
      text: {
        by: "char",
        mask: true,
        stagger: p(1 / 4),
        budget: p(4 / 3),
        enter: {
          on: "load",
          from: { y: "110%" },
          duration: p(3),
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
        duration: p(2),
        cover: p(1),
        ease: CURVES.film,
        stagger: LIFE,
        budget: p(1),
        cue: { with: "named" },
      },
    },
    // the figures come up one after another and count to themselves
    stat: {
      enter: {
        on: "load",
        from: rise(8),
        duration: p(2),
        cover: p(2 / 3),
        ease: CURVES.glide,
        stagger: COUNT,
        budget: p(3 / 4),
        cue: { with: "counted" },
      },
      slots: {
        reel: {
          enter: {
            on: "load",
            from: { y: "calc(100% - 1lh)" },
            duration: p(4),
            ease: CURVES.snap,
            stagger: COUNT,
            budget: p(3 / 4),
            cue: { with: "stat", gap: p(1 / 4) },
          },
        },
      },
    },
    // the profiles are controls: the frame is there at once, quick
    link: {
      enter: {
        on: "load",
        from: { opacity: 0, scale: 0.94 },
        duration: p(1),
        cover: p(2 / 3),
        ease: CURVES.glide,
        stagger: p(1 / 4),
        budget: p(2 / 3),
        cue: { with: "stat", gap: p(1) },
      },
      hover: { y: -3, ...spring("touch") },
      rest: { ...spring("touch") },
      press,
      slots: {
        icon: {
          enter: {
            on: "load",
            from: rack(6),
            duration: p(1),
            cover: p(2 / 3),
            ease: CURVES.film,
            stagger: p(1 / 4),
            budget: p(2 / 3),
            cue: { with: "link", gap: p(1 / 4) },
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
        line: p(1 / 4),
        enter: {
          on: "view",
          from: { y: "110%" },
          duration: p(3),
          ease: CURVES.glide,
        },
      },
      slots: {
        rule: {
          enter: {
            on: "view",
            from: grow("left"),
            duration: p(4),
            ease: CURVES.film,
            delay: p(1 / 2),
          },
        },
        actions: {
          enter: {
            on: "view",
            from: rack(6),
            duration: p(2),
            cover: p(1),
            ease: CURVES.film,
            delay: p(1),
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
            duration: p(3),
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
            duration: p(2),
            ease: CURVES.glide,
            stagger: p(1 / 4),
            budget: CAREER,
            delay: p(1),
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
        duration: p(2),
        cover: p(1),
        ease: CURVES.film,
        delay: p(8 / 3),
        hold: AFTER_OPENING,
      },
    },
    // and the film they are known for is read out last, as the sweep ends
    readout: {
      enter: {
        on: "view",
        along: "section",
        from: rack(8, { y: 6 }),
        duration: p(3),
        cover: p(1),
        ease: CURVES.film,
        delay: p(5),
        hold: AFTER_OPENING,
      },
    },

    /* ── Act III: known for ───────────────────────────────────────── */
    // even places sit high and come up from below; odd ones sit low and come
    // down from above; they meet in the zigzag
    role: {
      enter: S.column({
        scene: "signature",
        from: {
          opacity: 0,
          y: "calc((mod(var(--i, 0), 2) * 2 - 1) * -44px)",
          scale: 0.96,
        },
        stagger: KNOWN,
      }),
      slots: {
        image: {
          enter: S.settle({
            scene: "signature",
            from: { scale: 1.18 },
            stagger: KNOWN,
          }),
        },
      },
    },

    /* ── Act IV: the life in words ────────────────────────────────── */
    // the biography comes up slowly, a page being read
    prose: {
      enter: {
        on: "view",
        scene: "biography",
        from: { opacity: 0, y: 12 },
        duration: p(6),
        ease: READ,
        delay: p(1 / 2),
      },
    },
    alias: {
      enter: {
        on: "view",
        scene: "biography",
        from: rack(6, { y: 4 }),
        duration: p(2),
        cover: p(1),
        ease: CURVES.film,
        cue: { with: "prose", gap: p(3) },
      },
    },
    more: {
      enter: {
        on: "view",
        from: { opacity: 0, scale: 0.94 },
        duration: p(1),
        cover: p(2 / 3),
        ease: CURVES.glide,
        delay: p(1),
      },
    },

    /* ── Act V: the archive ───────────────────────────────────────── */
    // the periods run in from the right, the way time goes
    slide: { enter: S.shelf({ scene: "chapter" }) },
    // the decades and the filmography: a poster grid, each card comes up as
    // it is scrolled to, a step after its neighbour
    tile: { enter: S.column({ from: { ...rise(24), scale: 0.96 } }) },
    // the portraits develop as the first one did, from the sheet's middle
    print: {
      enter: S.shelf({
        scene: "sheet",
        from: { ...slide("right", S.rhythm.travel), ...dark(0.12, 0) },
      }),
    },
    tally: {
      enter: {
        on: "view",
        from: rack(6),
        duration: p(2),
        cover: p(1),
        ease: CURVES.film,
        delay: p(1),
      },
    },
    awards: {
      enter: { on: "view", from: rise(14), duration: p(3), ease: CURVES.glide },
    },
    meter: {
      enter: {
        on: "view",
        from: grow("left"),
        duration: p(4),
        ease: CURVES.film,
      },
    },
    laurel: {
      enter: { on: "view", from: rise(10), duration: p(3), ease: CURVES.glide },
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
      enter: S.arrow(),
      hover: { opacity: 1, ...spring("touch") },
      rest: { ...spring("touch") },
      press,
    },
  },
};

export const PERSON_OPTIONS = {
  scope: "person",
  opening: p(2 / 3),
  inset: 0.2,
  tempo: p(1 / 3),
  patience: p(2),
  glide: pan("smooth"),
  // a heading says its name before the list under it comes in
  leads: { header: p(1) },

  /*
   * The sitting reads from the top down, each line let land before the next:
   *
   *   light    the room's light is up          (screen + ¼ beat)
   *   sat      the face can be read            (portrait + 2½ beats)
   *   named    the name is set
   *   counted  the life has been told; the figures begin
   *   rest     the profiles are there; the career begins on this beat
   */
  marks: {
    light: { with: "backdrop.screen", at: 1, gap: p(1 / 4) },
    sat: { with: "portrait", gap: p(5 / 2) },
    named: { after: "name.text", gap: -p(4 / 3) },
    counted: { after: "life", gap: -p(5 / 4) },
    rest: { with: "link", gap: p(2 / 3) },
  },
  // the portraits on the sheet are laid out from its middle
  fans: { print: "center" },
  ticks: { sheet: PRINT },
  // the face the hand chose, held up round, is set down in the dock gently:
  // slower than a poster's flight, and it sinks late, like a print laid down
  handoff: { duration: p(3), ease: [0.32, 0, 0.1, 1], arc: [0.7, 0, 0.24, 1] },
} as const;

const PERSON = defineStage({
  ...PERSON_OPTIONS,
  motion: PERSON_MOTION,
  parts: PARTS,
  sections: SECTIONS,
});

export const PersonPart = PERSON.Part;
export const PersonSection = PERSON.Section;
export const PersonHeader = PERSON.Header;
export const PersonText = PERSON.Text;

export function PersonStage({ children }: { children: ReactNode }) {
  return (
    <PERSON.StageRoot lightLinger={0}>
      {children}
      <Grain dose="fine" layer={Z_INDEX.GRAIN} />
    </PERSON.StageRoot>
  );
}
