import { PHI } from "@/design/tokens/harmony";

/*
 * Springs for things that follow a hand: the glass lens, the cursor, a tilted
 * card and the projector. A move that goes from one place to another uses a
 * named spring from choreography/pace instead.
 */
export const CRITICAL = Infinity;

export const period = (q: number) => PHI ** (-q / 4);

export function ratioFor(n: number) {
  if (n === CRITICAL) return 1;
  const decay = n * Math.log(PHI);
  return decay / Math.sqrt(Math.PI ** 2 + decay ** 2);
}

export interface Tone {
  stiffness: number;
  damping: number;
}

export function tone(q: number, n = CRITICAL): Tone {
  const omega = (2 * Math.PI) / period(q);
  return { stiffness: omega ** 2, damping: 2 * ratioFor(n) * omega };
}
