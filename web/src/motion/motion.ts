import type { Choreography } from "@/motion/choreography/choreo";
import { spring } from "@/motion/choreography/pace";

/*
 * Every page moves the same way, and this is the whole of it. A page does not
 * choreograph: it comes in once, racking into focus (blur and fade, in CSS:
 * `page-focus` and `page-fade` in `interaction.css`, on the stage root's
 * `data-entrance`). Past that only the picture and what a hand touches move.
 *
 * A hand's answer is a look on a named spring (pace.ts): `touch` for a press
 * and the small things, `smooth` for a picture easing back. Nothing here
 * writes a duration or a curve of its own; tests/motion.test.ts holds that.
 */

const TOUCH = spring("touch");
const SMOOTH = spring("smooth");

/**
 * The parts that belong to the picture (`Backdrop`): the projector brings
 * them up, never the page. They keep their own motion, which each page writes
 * beside its stage.
 */
export const PICTURE = ["backdrop", "iris"] as const;

/** What a hand does to the things every page shares. */
export const HAND: NonNullable<Choreography<never>["kinds"]> = {
  media: {
    press: { ...TOUCH, scale: 0.97 },
    rest: SMOOTH,
    slots: {
      image: {
        hover: { ...SMOOTH, scale: 1.04 },
        rest: SMOOTH,
      },
    },
  },
  button: {
    press: { ...TOUCH, scale: 0.96 },
    rest: TOUCH,
  },
  segmented: {
    slots: {
      tab: {
        follow: { ...TOUCH, of: ["color"] },
        press: { ...TOUCH, scale: 0.96 },
      },
    },
  },
  arrow: {
    hover: { ...TOUCH, opacity: 1 },
    press: { ...TOUCH, scale: 0.96 },
    rest: TOUCH,
  },
};
