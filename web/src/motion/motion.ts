import type { Bezier, Choreography } from "@/motion/choreography/choreo";

/*
 * Every page moves the same way, and this is the whole of it. A page does not
 * choreograph and has no entrance: its content is there as soon as it is
 * drawn. Only the picture and what a hand touches move.
 *
 * Raw numbers: seconds, pixels. Nothing is computed. To change how the app
 * moves, change a number here.
 */

const GLIDE: Bezier = [0.16, 1, 0.3, 1];

/**
 * The parts that belong to the picture (`Backdrop`): the projector brings
 * them up, never the page. They keep their own motion, which each page writes
 * beside its stage.
 */
export const PICTURE = ["backdrop", "iris"] as const;

/** What a hand does to the things every page shares. */
export const HAND: NonNullable<Choreography<never>["kinds"]> = {
  media: {
    press: { duration: 0.25, ease: GLIDE, scale: 0.97 },
    rest: { duration: 0.55, ease: GLIDE },
    slots: {
      image: {
        hover: { duration: 0.55, ease: GLIDE, scale: 1.04 },
        rest: { duration: 0.55, ease: GLIDE },
      },
    },
  },
  button: {
    press: { duration: 0.25, ease: GLIDE, scale: 0.96 },
    rest: { duration: 0.25, ease: GLIDE },
  },
  segmented: {
    slots: {
      tab: {
        follow: { duration: 0.25, ease: GLIDE, of: ["color"] },
        press: { duration: 0.25, ease: GLIDE, scale: 0.96 },
      },
    },
  },
  arrow: {
    hover: { duration: 0.25, ease: GLIDE, opacity: 1 },
    press: { duration: 0.25, ease: GLIDE, scale: 0.96 },
    rest: { duration: 0.25, ease: GLIDE },
  },
};
