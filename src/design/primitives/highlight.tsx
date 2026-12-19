"use client";

import {
  createContext,
  type FocusEvent,
  type ReactNode,
  use,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cn, recipe } from "@/design/tokens/recipe";

export const HIGHLIGHT = {
  fill: recipe({ base: "rounded-card bg-fill" }),
} as const;

const LIT = "[data-highlighted]";
const SHEET = "ui-sheet pointer-events-none absolute top-0 left-0 -z-10";
const LINGER = 90;

export function offsetIn(frame: HTMLElement, target: HTMLElement) {
  const box = frame.getBoundingClientRect();
  const rect = target.getBoundingClientRect();
  const scale = frame.offsetWidth ? box.width / frame.offsetWidth : 1;
  return {
    height: rect.height / scale,
    width: rect.width / scale,
    x: (rect.left - box.left) / scale - frame.clientLeft + frame.scrollLeft,
    y: (rect.top - box.top) / scale - frame.clientTop + frame.scrollTop,
  };
}

type Lit = string | readonly string[];

function litIn(frame: HTMLElement, selector: Lit) {
  const order = typeof selector === "string" ? [selector] : selector;
  for (const [rank, each] of order.entries())
    for (const node of frame.querySelectorAll<HTMLElement>(each))
      if (node.closest("[data-sheet-frame]") === frame)
        return { node, rest: rank > 0 };
  return null;
}

export function FollowSheet({
  className,
  halo = 0,
  selector = LIT,
  target,
}: {
  className?: string;
  halo?: number | ((target: HTMLElement) => number);
  selector?: Lit;
  target?: HTMLElement | null;
}) {
  const sheet = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = sheet.current;
    const frame = el?.parentElement;
    if (!el || !frame) return;
    frame.dataset.sheetFrame = "";

    let current: HTMLElement | null = null;
    let linger = 0;
    const sizes = new ResizeObserver(() => place());

    const look = (next: HTMLElement) => {
      el.className = cn(SHEET, HIGHLIGHT.fill(), className, next.dataset.sheet);
    };

    const place = () => {
      if (!current) return;
      const inset = typeof halo === "function" ? halo(current) : halo;
      const { height, width, x, y } = offsetIn(frame, current);
      el.dataset.kind = current.dataset.kind ?? "";
      el.style.width = `${width + inset * 2}px`;
      el.style.height = `${height + inset * 2}px`;
      el.style.transform = `translate(${x - inset}px, ${y - inset}px)`;
    };

    const show = (next: HTMLElement | null) => {
      window.clearTimeout(linger);
      if (next === current) return place();
      if (!next) {
        linger = window.setTimeout(() => {
          if (current) sizes.unobserve(current);
          current = null;
          el.dataset.on = "false";
        }, LINGER);
        return;
      }
      const first = el.dataset.on !== "true";
      if (current) sizes.unobserve(current);
      current = next;
      look(next);
      sizes.observe(next);
      if (first) {
        el.style.transition = "none";
        place();
        void el.offsetWidth;
        el.style.removeProperty("transition");
      } else place();
      el.dataset.on = "true";
    };

    sizes.observe(frame);
    if (target !== undefined) {
      show(target);
      return () => {
        window.clearTimeout(linger);
        sizes.disconnect();
      };
    }

    const follow = () => {
      const lit = litIn(frame, selector);
      if (lit?.rest) el.dataset.rest = "";
      else delete el.dataset.rest;
      show(lit?.node ?? null);
    };
    follow();
    const marks = new MutationObserver(follow);
    marks.observe(frame, {
      attributeFilter: ["data-highlighted", "data-active"],
      attributes: true,
      childList: true,
      subtree: true,
    });
    return () => {
      window.clearTimeout(linger);
      marks.disconnect();
      sizes.disconnect();
    };
  }, [className, halo, selector, target]);

  return (
    <span
      aria-hidden="true"
      className={cn(SHEET, HIGHLIGHT.fill(), className)}
      data-on="false"
      ref={sheet}
    />
  );
}

interface Tracker {
  focus: (key: string | null) => void;
  hover: (key: string | null) => void;
  active: string | null;
}

const HighlightContext = createContext<Tracker | null>(null);

export function HighlightGroup({
  as: Tag = "div",
  children,
  className,
  selector,
  sheet,
}: {
  as?: "div" | "ul" | "ol" | "nav";
  children: ReactNode;
  className?: string;
  selector?: Lit;
  sheet?: string;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const tracker: Tracker = {
    active: hovered ?? focused,
    focus: setFocused,
    hover: setHovered,
  };

  return (
    <HighlightContext value={tracker}>
      <Tag
        className={cn("relative isolate", className)}
        onPointerLeave={() => setHovered(null)}
      >
        <FollowSheet className={sheet} selector={selector} />
        {children}
      </Tag>
    </HighlightContext>
  );
}

export function useHighlight(key: string, className?: string) {
  const tracker = use(HighlightContext);
  const lit = tracker?.active === key;
  return {
    node: null,
    props: {
      "data-highlighted": lit || undefined,
      "data-sheet": className,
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
