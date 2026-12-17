"use client";

import {
  Children,
  Fragment,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import type { Deal } from "@/design/tokens/deal";
import { TONE } from "@/design/tokens/tones";
import { cn, recipe } from "@/design/tokens/recipe";
import { Part } from "@/motion/choreography/stage";
import { afterPaint } from "@/motion/core/engine";
import { useReducedMotion } from "@/motion";
import { Button } from "@/design/primitives/button";
import { Glyph } from "@/design/primitives/icon";
import { cursorProps } from "@/motion/cursor/props";

export const CAROUSEL = {
  root: recipe({ base: "relative w-full" }),
  track: recipe({
    // the 4px round the track is room for a card's focus outline
    base: "relative -m-1 flex p-1 scroll-px-1 snap-x snap-mandatory cursor-grab touch-pan-y gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain select-none data-[dragging=true]:cursor-grabbing data-[dragging=true]:snap-none",
  }),
  slide: recipe({ base: "shrink-0 snap-start" }),
  arrow: recipe({
    base: [
      "liquid-touch center absolute top-(--arrow-y,50%) z-10 size-control-md -translate-y-1/2 cursor-pointer",
      TONE.arrows,
    ],
    variants: {
      side: { left: "left-2 sm:left-3", right: "right-2 sm:right-3" },
      visible: {
        false: "pointer-events-none scale-75 opacity-0",
        true: "scale-100 opacity-100",
      },
    },
    defaultVariants: { visible: true },
  }),
  icon: recipe({ base: "center size-4.5 text-[18px]" }),
} as const;

const TRACK = cursorProps({ mode: "drag" });
const FRAME = "[data-cursor-frame]";

function useArrowLine(box: { current: HTMLElement | null }) {
  useEffect(() => {
    const holder = box.current;
    const root = holder?.querySelector<HTMLElement>(
      '[aria-roledescription="carousel"]',
    );
    if (!holder || !root) return;
    let frame: HTMLElement | null = null;
    const place = () => {
      frame = root.querySelector<HTMLElement>(FRAME);
      if (!frame) return holder.style.removeProperty("--arrow-y");
      let top = 0;
      let node: HTMLElement | null = frame;
      while (node && node !== root) {
        top += node.offsetTop;
        const parent = node.offsetParent as HTMLElement | null;
        if (!parent || !root.contains(parent)) {
          top -= root.offsetTop;
          break;
        }
        node = parent;
      }
      holder.style.setProperty(
        "--arrow-y",
        `${Math.round(top + frame.offsetHeight / 2)}px`,
      );
      observer.observe(frame);
    };
    const observer = new ResizeObserver(place);
    observer.observe(root);
    return () => observer.disconnect();
  }, [box]);
}

const SIDES = ["left", "right"] as const;
const EDGE_TOLERANCE = 4;
const DRAG_THRESHOLD = 5;
/** How much of the row an arrow moves by; snapping lands it on a slide. */
const SCROLL_STEP = 0.8;

const ARROW = {
  left: {
    direction: -1,
    icon: "solar:alt-arrow-left-linear",
    label: "Scroll left",
  },
  right: {
    direction: 1,
    icon: "solar:alt-arrow-right-linear",
    label: "Scroll right",
  },
} as const;

interface ScrollState {
  left: boolean;
  right: boolean;
}

function offsetTopWithin(frame: HTMLElement, track: HTMLElement): number {
  let offset = 0;
  for (
    let node: HTMLElement | null = frame;
    node && node !== track;
    node = node.offsetParent as HTMLElement | null
  ) {
    offset += node.offsetTop;
  }
  return offset;
}

function clipPathFor(
  width: number,
  height: number,
  inset: number,
  top: number,
  bottom: number,
  r: number,
): string {
  const left = inset;
  const right = width - inset;
  const arc = (x: number, y: number) => `A${r} ${r} 0 0 1 ${x} ${y}`;
  return `path("${[
    `M0 0H${width}V${top}L${right - r} ${top}`,
    arc(right, top + r),
    `V${bottom - r}`,
    arc(right - r, bottom),
    `L${width} ${bottom}V${height}H0V${bottom}L${left + r} ${bottom}`,
    arc(left, bottom - r),
    `V${top + r}`,
    arc(left + r, top),
    `L0 ${top}Z`,
  ].join("")}")`;
}

function rackClip(track: HTMLElement, selector: string): string | null {
  const frame = track.querySelector<HTMLElement>(selector);
  if (!frame) return null;
  const radius = Number.parseFloat(getComputedStyle(frame).borderTopLeftRadius);
  if (!(radius > 0)) return null;
  const width = track.offsetWidth;
  const height = track.offsetHeight;
  const offset = offsetTopWithin(frame, track);
  const top = Math.max(0, offset);
  const bottom = Math.min(height, offset + frame.offsetHeight);
  const r = Math.min(radius, (bottom - top) / 2, width / 2);
  if (!(r > 0) || width === 0) return null;
  const inset = Number.parseFloat(getComputedStyle(track).paddingLeft) || 0;
  return clipPathFor(width, height, inset, top, bottom, r);
}

function useDragScroll(ref: { current: HTMLElement | null }): void {
  useEffect(() => {
    const track = ref.current;
    if (!track) return;
    let startX = 0;
    let startLeft = 0;
    let pressed = false;
    let dragged = false;

    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      pressed = true;
      dragged = false;
      startX = event.clientX;
      startLeft = track.scrollLeft;
    };
    const onMove = (event: PointerEvent) => {
      if (!pressed) return;
      /* The button came up where no pointerup reached us (off the window). */
      if ((event.buttons & 1) === 0) return onUp();
      const delta = event.clientX - startX;
      if (!dragged && Math.abs(delta) > DRAG_THRESHOLD) {
        dragged = true;
        track.dataset.dragging = "true";
      }
      if (dragged) track.scrollLeft = startLeft - delta;
    };
    const onUp = () => {
      pressed = false;
      delete track.dataset.dragging;
      // the click, if any, comes before this; a drag never outlives its press
      if (dragged)
        setTimeout(() => {
          dragged = false;
        }, 0);
    };
    /*
     * The click a drag ends in is swallowed at the window, before anything
     * else hears it: the hand-off listens on the document and would lift the
     * poster under the cursor as if it had been chosen.
     */
    const onClickCapture = (event: MouseEvent) => {
      if (!dragged) return;
      if (!(event.target instanceof Node) || !track.contains(event.target))
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      dragged = false;
    };

    track.addEventListener("pointerdown", onDown);
    window.addEventListener("click", onClickCapture, true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("blur", onUp);
    return () => {
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", onUp);
      track.removeEventListener("pointerdown", onDown);
      window.removeEventListener("click", onClickCapture, true);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [ref]);
}

/** The slide an arrow, Home or End moves to; null when there is none. */
export function slideFor(
  key: string,
  from: number,
  holds: readonly boolean[],
): number | null {
  const step =
    key === "ArrowRight" || key === "Home"
      ? 1
      : key === "ArrowLeft" || key === "End"
        ? -1
        : 0;
  if (!step) return null;
  let index =
    key === "Home" ? 0 : key === "End" ? holds.length - 1 : from + step;
  for (; index >= 0 && index < holds.length; index += step) {
    if (holds[index]) return index;
  }
  return null;
}

export function firstInView(
  edges: readonly number[],
  scrollLeft: number,
): number {
  const index = edges.findIndex((edge) => edge >= scrollLeft - EDGE_TOLERANCE);
  return index < 0 ? edges.length - 1 : index;
}

const FOCUSABLE = "a[href], button, input, select, textarea, [tabindex]";
const ROVED = "data-roved";

const focusables = (slide: Element) =>
  Array.from(slide.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) =>
      element.hasAttribute(ROVED) || element.getAttribute("tabindex") !== "-1",
  );

/*
 * One Tab stop for the whole row: only the current slide's controls stay in
 * the Tab order, and the arrow keys move which slide that is.
 */
function useRovingSlides(ref: { current: HTMLElement | null }) {
  const current = useRef(0);

  useEffect(() => {
    const track = ref.current;
    if (!track) return;
    const slides = () => Array.from(track.children) as HTMLElement[];

    const seat = (index: number) => {
      current.current = index;
      slides().forEach((slide, at) => {
        for (const element of focusables(slide)) {
          if (at === index) {
            if (element.hasAttribute(ROVED)) {
              element.removeAttribute(ROVED);
              element.removeAttribute("tabindex");
            }
          } else {
            element.setAttribute(ROVED, "");
            element.setAttribute("tabindex", "-1");
          }
        }
      });
    };

    const measure = () => {
      if (track.contains(document.activeElement)) return seat(current.current);
      const edges = slides().map(
        (slide) => slide.offsetLeft - track.offsetLeft,
      );
      seat(Math.max(0, firstInView(edges, track.scrollLeft)));
    };
    /*
     * The tab stop only matters by the next key press: the slides are
     * measured once, just after a paint, where their places are laid out
     * already. Measured on mount, or as cards stream in, it lays the whole
     * arriving page out in the middle of its commit.
     */
    let pending: (() => void) | null = null;
    const settle = () => {
      pending ??= afterPaint(() => {
        pending = null;
        if (track.isConnected) measure();
      });
    };

    const onFocus = (event: FocusEvent) => {
      const index = slides().findIndex((slide) =>
        slide.contains(event.target as Node),
      );
      if (index >= 0) seat(index);
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const all = slides();
      const from = all.findIndex((slide) =>
        slide.contains(event.target as Node),
      );
      if (from < 0) return;
      const next = slideFor(
        event.key,
        from,
        all.map((slide) => focusables(slide).length > 0),
      );
      if (next === null) return;
      event.preventDefault();
      seat(next);
      focusables(all[next]!)[0]?.focus();
    };

    const changes = new MutationObserver(settle);
    changes.observe(track, { childList: true, subtree: true });
    track.addEventListener("scroll", settle, { passive: true });
    track.addEventListener("focusin", onFocus);
    track.addEventListener("keydown", onKey);
    settle();
    return () => {
      pending?.();
      changes.disconnect();
      track.removeEventListener("scroll", settle);
      track.removeEventListener("focusin", onFocus);
      track.removeEventListener("keydown", onKey);
    };
  }, [ref]);
}

interface RackProps {
  children: ReactNode;
  className?: string;
  classNames: { arrow?: string; root?: string; slide?: string; track?: string };
  label?: string;
  onNearEnd?: () => void;
  part: string;
}

function Rack({
  children,
  className,
  classNames,
  label,
  onNearEnd,
  part,
}: RackProps) {
  const track = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [scroll, setScroll] = useState<ScrollState>({
    left: false,
    right: false,
  });
  const nearEnd = useEffectEvent(() => onNearEnd?.());
  useDragScroll(track);
  useRovingSlides(track);

  /*
   * The browser says when the first or last slide leaves or enters the row:
   * that is where the arrows show, and the last slide coming within a row's
   * width of the edge asks for more.
   */
  useEffect(() => {
    const el = track.current;
    const first = el?.firstElementChild;
    const last = el?.lastElementChild;
    if (!el || !first || !last) return;
    const edges = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const hidden = entry.intersectionRatio < 1;
          const side = entry.target === first ? "left" : "right";
          setScroll((previous) =>
            previous[side] === hidden
              ? previous
              : { ...previous, [side]: hidden },
          );
        }
      },
      { root: el, rootMargin: `100% ${EDGE_TOLERANCE}px`, threshold: 1 },
    );
    edges.observe(first);
    if (last !== first) edges.observe(last);
    else setScroll((previous) => ({ ...previous, right: false }));
    const end = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) nearEnd();
      },
      { root: el, rootMargin: "0px 100% 0px 0px" },
    );
    end.observe(last);
    const clip = new ResizeObserver(() => {
      el.style.clipPath = rackClip(el, FRAME) ?? "";
    });
    clip.observe(el);
    return () => {
      edges.disconnect();
      end.disconnect();
      clip.disconnect();
    };
  }, [children]);

  const scrollBy = (direction: -1 | 1) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({
      left: el.clientWidth * SCROLL_STEP * direction,
      behavior: reduced ? "instant" : "smooth",
    });
  };

  const slideClass = CAROUSEL.slide({ className: classNames.slide });

  return (
    <div
      aria-label={label}
      aria-roledescription="carousel"
      className={CAROUSEL.root({ className: classNames.root })}
      role="group"
    >
      <div
        {...TRACK}
        className={CAROUSEL.track({ className: [classNames.track, className] })}
        onDragStart={(event) => event.preventDefault()}
        ref={track}
      >
        {Children.toArray(children).map((child, index) => (
          <Fragment key={(child as { key?: string | null }).key ?? index}>
            <Part className={slideClass} index={index} name={part}>
              {child}
            </Part>
          </Fragment>
        ))}
      </div>

      {SIDES.map((side) => {
        const visible = scroll[side];
        const arrow = ARROW[side];
        return (
          <Button
            aria-hidden={!visible}
            aria-label={arrow.label}
            className={CAROUSEL.arrow({
              side,
              visible,
              className: classNames.arrow,
            })}
            key={side}
            onClick={() => scrollBy(arrow.direction)}
            // The keyboard moves with the arrow keys instead.
            tabIndex={-1}
          >
            <Glyph className={CAROUSEL.icon()} icon={arrow.icon} />
          </Button>
        );
      })}
    </div>
  );
}

interface CarouselProps {
  part: string;
  children: ReactNode;
  arrowClassName?: string;
  className?: string;
  deal?: Deal;
  itemClassName?: string;
  label?: string;
  onNearEnd?: () => void;
}

export function Carousel({
  part,
  arrowClassName,
  className,
  deal,
  itemClassName,
  ...props
}: CarouselProps) {
  const box = useRef<HTMLDivElement>(null);
  useArrowLine(box);
  return (
    <div className="contents" ref={box}>
      <Rack
        {...props}
        className={className}
        classNames={{
          arrow: cn("choreo-arrow", arrowClassName),
          root: deal && `deal-${deal}`,
          track: deal && "deal-row",
          slide: cn("ui-slide", itemClassName),
        }}
        part={part}
      />
    </div>
  );
}
