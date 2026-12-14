import type { Enter, Look } from "./choreo";
import { CURVES, rise, slide } from "./shapes";

/*
 * How a list comes in, the same on every page.
 *
 * A page keeps its own beat (`beats`, `golden`): that is what makes the home
 * page, a person and a film sound different. But a list is a list wherever it
 * is, so what a list *does* is written once, and each page only says how long
 * its own beat makes the parts:
 *
 *   anchor    the one thing a list is built around (the big trailer, the
 *             crown, the cover): it comes first, a little heavier
 *   shelf     a row that scrolls sideways: each card runs in from the side it
 *             scrolls from
 *   column    a stack read downward: each line comes up from below
 *
 * Every list item takes the same time, on the same curve, whatever it is and
 * whichever section it is in. Followers wait for their anchor by the same
 * fraction, so the page reads: heading, anchor, then the rest one after the
 * next. Nothing in a list ever arrives on a curve or a clock of its own.
 */

export interface Rhythm {
  /** Seconds one list item takes. */
  item: number;
  /** Seconds the anchor takes: a little longer than an item. */
  anchor: number;
  /** Seconds between neighbours (the stagger stops growing at the eighth). */
  step: number;
  /** Seconds the whole list may spread over, however long it is. */
  budget: number;
  /** Seconds a follower waits after its anchor has begun. */
  hand: number;
  /** Seconds opacity takes beside a move. */
  cover: number;
  /** Pixels a card runs in from the side. */
  travel: number;
  /** Pixels a line comes up from below. */
  lift: number;
}

type More = Partial<Enter>;

/** A card past its row is in place before the row is swiped to. */
export const PAST_ROW = "var(--i, 0) + 1 - var(--deal-n, 99)";

/** What every list follows its anchor by, as a fraction of the anchor. */
export const handAt = (rhythm: Rhythm): number => rhythm.hand / rhythm.anchor;

export function shelves(rhythm: Rhythm) {
  const { item, anchor, step, budget, hand, cover, travel, lift } = rhythm;

  return {
    rhythm,

    /** The thing a list is built around. Pass its own look in `from`. */
    anchor: (more: More = {}): Enter => ({
      on: "view",
      from: { ...rise(lift), scale: 0.97 },
      duration: anchor,
      cover,
      ease: CURVES.glide,
      ...more,
    }),

    /** A row that scrolls sideways: cards run in from its right. */
    shelf: (more: More = {}): Enter => ({
      on: "view",
      beyond: PAST_ROW,
      from: slide("right", travel),
      duration: item,
      cover,
      ease: CURVES.glide,
      stagger: step,
      budget,
      ...more,
    }),

    /** A stack read downward: each line comes up in turn. */
    column: (more: More = {}): Enter => ({
      on: "view",
      from: rise(lift),
      duration: item,
      cover,
      ease: CURVES.glide,
      stagger: step,
      budget,
      ...more,
    }),

    /** What follows an anchor, whichever list it is in. */
    after: (name: string, more: More = {}): More => ({
      cue: { with: name, at: handAt(rhythm) },
      ...more,
    }),

    /** The arrows come last, once the cards have settled. */
    arrow: (more: More = {}): Enter => ({
      on: "view",
      along: "section",
      from: { opacity: 0 },
      duration: item,
      ease: CURVES.glide,
      delay: anchor,
      ...more,
    }),

    /** A picture settling inside its frame: the same length in every list. */
    settle: (more: More = {}): Enter => ({
      on: "view",
      from: { scale: 1.12 } satisfies Look,
      duration: anchor + hand,
      ease: CURVES.film,
      ...more,
    }),
  };
}
