import type { CSSProperties, JSX } from "react";
import "./read.css";

/**
 * A paragraph lit word by word as it is scrolled through (`read.css`). It
 * renders the words in place, so the text reads and selects as one; only
 * their opacity is moved, by the scroll and never by script.
 */
export function Read({
  className,
  flow = false,
  style,
  text,
}: {
  className?: string;
  /** Light each word by its own place in the window, not by the paragraph's. */
  flow?: boolean;
  /** The reading's tuning: `--read-from`, `--read-span`, `--read-tail`, `--read-dim`. */
  style?: CSSProperties;
  text: string;
}): JSX.Element {
  const parts = text.split(/(\s+)/);
  const count = parts.filter((part) => part && !/^\s+$/.test(part)).length;
  let at = 0;
  return (
    <span
      className={[flow ? "cine-read-flow" : "cine-read", "block", className]
        .filter(Boolean)
        .join(" ")}
      style={{ ...style, "--n": Math.max(count - 1, 1) } as CSSProperties}
    >
      {parts.map((part, key) =>
        !part || /^\s+$/.test(part) ? (
          part
        ) : (
          <span data-r="" key={key} style={{ "--r": at++ } as CSSProperties}>
            {part}
          </span>
        ),
      )}
    </span>
  );
}
