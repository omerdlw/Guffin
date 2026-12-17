"use client";

import { Icon, type IconProps } from "@/design/primitives/icon";
import { cn } from "@/design/tokens/recipe";
import { leave, spring } from "@/design/tokens/motion";
import { AnimatePresence, motion, useReducedMotion } from "@/motion";

interface Piece {
  digit: boolean;
  key: string;
  text: string;
}

const shapeOf = (text: string) => text.replace(/\d+/g, "#");

function pieces(text: string): Piece[] {
  const list: Piece[] = [];
  let words = 0;
  let numbers = 0;
  for (const [run] of text.matchAll(/\d+|\D+/g)) {
    if (/^\d/.test(run)) {
      const number = numbers++;
      Array.from(run).forEach((digit, index) => {
        list.push({
          digit: true,
          key: `n${number}:${run.length - 1 - index}`,
          text: digit,
        });
      });
    } else {
      list.push({ digit: false, key: `t${words++}`, text: run });
    }
  }
  return list;
}

const IN = spring("snappy");
const OUT = leave("touch");

/* A label changes as one: it crosses over, it does not travel. */
const roll = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: IN },
  exit: { opacity: 0, transition: OUT },
};

const swap = {
  initial: { opacity: 0, scale: 0.84 },
  animate: { opacity: 1, scale: 1, transition: IN },
  exit: { opacity: 0, scale: 1.12, transition: OUT },
};

const cut = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0 } },
  exit: { opacity: 0, transition: { duration: 0 } },
};

/*
 * An icon swaps only when the glyph does: a class that changes with it (a
 * colour) is carried to the glyph in place, so the same glyph is never faded
 * out and back in, and a press that toggles quickly cannot leave two glyphs
 * crossing over each other.
 */
export function ActionIcon({ size = 16, ...props }: IconProps) {
  const moves = useReducedMotion() ? cut : swap;
  return (
    <span className="center relative shrink-0">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          className="center"
          key={typeof props.icon === "string" ? props.icon : props.icon?.body}
          {...moves}
        >
          <Icon size={size} {...props} />
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function ActionLabel({
  children,
  className = "truncate",
}: {
  children: string;
  className?: string;
}) {
  const moves = useReducedMotion() ? cut : roll;
  /*
   * The new label takes its place at once and the old one fades over it. A
   * label that waited for the old one to leave changed the button's width
   * twice, through an empty frame, and one changed again before that ended
   * was dropped.
   */
  return (
    <span className={cn("relative overflow-hidden", className)}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          className="inline-block whitespace-pre"
          key={shapeOf(children)}
          {...moves}
        >
          <AnimatePresence initial={false} mode="popLayout">
            {pieces(children).map((piece) =>
              piece.digit ? (
                <motion.span
                  className="inline-block tabular-nums"
                  key={`${piece.key}=${piece.text}`}
                  {...moves}
                >
                  {piece.text}
                </motion.span>
              ) : (
                <motion.span key={piece.key}>{piece.text}</motion.span>
              ),
            )}
          </AnimatePresence>
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
