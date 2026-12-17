import type { CSSProperties, JSX } from "react";
import "./read.css";

export function Read({
  className,
  flow = false,
  style,
  text,
}: {
  className?: string;
  flow?: boolean;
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
