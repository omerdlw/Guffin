import type { Choreography } from "@/motion/choreography/choreo";
import { spring } from "@/motion/choreography/pace";

const TOUCH = spring("touch");
const SMOOTH = spring("smooth");

export const PICTURE = ["backdrop", "iris"] as const;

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
