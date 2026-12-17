"use client";

import {
  createContext,
  type FocusEvent,
  type ReactNode,
  use,
  useId,
  useState,
} from "react";
import { recipe } from "@/design/tokens/recipe";
import { INSTANT } from "@/design/tokens/motion";
import { LayoutGroup, motion } from "@/motion";

export const HIGHLIGHT = {
  fill: recipe({ base: "-z-10 rounded-card bg-fill" }),
} as const;

const HIGHLIGHT_STYLE = {
  inset: 0,
  pointerEvents: "none",
  position: "absolute",
} as const;

const MOVE = { layout: INSTANT } as const;

interface Tracker {
  active: string | null;
  focus: (key: string | null) => void;
  hover: (key: string | null) => void;
  id: string;
}

function SlidingHighlight({
  className,
  layoutId,
}: {
  className?: string;
  layoutId: string;
}) {
  return (
    <motion.span
      aria-hidden="true"
      className={className ?? HIGHLIGHT.fill()}
      layoutId={layoutId}
      style={HIGHLIGHT_STYLE}
      transition={MOVE}
    />
  );
}

const HighlightContext = createContext<Tracker | null>(null);

export function HighlightGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const tracker: Tracker = {
    active: hovered ?? focused,
    focus: setFocused,
    hover: setHovered,
    id,
  };

  return (
    <HighlightContext value={tracker}>
      <LayoutGroup id={id}>
        <div className={className} onPointerLeave={() => setHovered(null)}>
          {children}
        </div>
      </LayoutGroup>
    </HighlightContext>
  );
}

/**
 * The sliding fill for one row. A lit row says so (`data-highlighted`), so its
 * tertiary text rises a rank over the fill (content.css).
 */
export function useHighlight(key: string, className?: string) {
  const tracker = use(HighlightContext);
  const lit = tracker?.active === key;
  return {
    node: lit ? (
      <SlidingHighlight
        className={className}
        layoutId={`highlight-${tracker.id}`}
      />
    ) : null,
    props: {
      "data-highlighted": lit || undefined,
      onBlur: () => tracker?.focus(null),
      onFocus: (event: FocusEvent<HTMLElement>) => {
        if (event.target.matches(":focus-visible")) tracker?.focus(key);
      },
      onPointerEnter: () => tracker?.hover(key),
    },
  };
}

export function useHighlightReset() {
  const tracker = use(HighlightContext);
  return { onPointerEnter: () => tracker?.hover(null) };
}
