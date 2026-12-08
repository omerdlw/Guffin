"use client";

import {
  Children,
  Fragment,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { cornerSvg, SMOOTHING } from "@/design/tokens/corner";
import type { Deal } from "@/design/tokens/deal";
import { TONE } from "@/design/tokens/tones";
import { cn, recipe } from "@/design/tokens/recipe";
import { Part, useGlide } from "@/motion/choreography/stage";
import { bezier } from "@/motion/core/math";
import { useHydratedReducedMotion } from "@/motion/core/react";
import { Button } from "@/design/primitives/button";
import { Glyph } from "@/design/primitives/icon";

export const CAROUSEL = {
  root: recipe({ base: "relative w-full" }),
  track: recipe({
    base: "relative flex cursor-grab touch-pan-y gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain select-none data-[dragging=true]:cursor-grabbing",
  }),
  slide: recipe({ base: "shrink-0" }),
  arrow: recipe({
    base: [
      "liquid-touch center absolute top-(--arrow-y,50%) z-10 size-control-chrome -translate-y-1/2 cursor-pointer sm:size-control-md",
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

type CarouselGlide = (
  track: HTMLElement,
  target: number,
) => (() => void) | void;

const TRACK = { "data-cursor": "drag" } as const;
const FRAME = "[data-cursor-frame]";

const jump: CarouselGlide = (track, target) => {
  track.scrollLeft = target;
};

function usePan(): CarouselGlide {
  const spec = useGlide();
  const reduced = useHydratedReducedMotion();
  return useMemo(() => {
    if (!spec || reduced) return jump;
    const ease = bezier(...spec.ease);
    const span = spec.duration * 1000;
    return (track, target) => {
      const from = track.scrollLeft;
      const start = performance.now();
      let frame = 0;
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / span);
        track.scrollLeft = from + (target - from) * ease(t);
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
      return () => cancelAnimationFrame(frame);
    };
  }, [spec, reduced]);
}

function useArrowLine(box: { current: HTMLElement | null }) {
  useEffect(() => {
    const holder = box.current;
    const root = holder?.querySelector<HTMLElement>(
      '[aria-roledescription="carousel"]',
    );
    if (!holder || !root || typeof ResizeObserver === "undefined") return;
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

const NEAR_END_VIEWPORTS = 2;
const SIDES = ["left", "right"] as const;
const EDGE_TOLERANCE = 4;
const DRAG_THRESHOLD = 5;
const SCROLL_STEP = 0.8;
const END_SNAP_RATIO = 0.25;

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

function readScroll(track: HTMLElement): ScrollState {
  return {
    left: track.scrollLeft > EDGE_TOLERANCE,
    right:
      track.scrollLeft + track.clientWidth < track.scrollWidth - EDGE_TOLERANCE,
  };
}

function glideTarget(track: HTMLElement, direction: -1 | 1): number {
  const max = track.scrollWidth - track.clientWidth;
  const wanted = track.scrollLeft + track.clientWidth * SCROLL_STEP * direction;
  const edges = Array.from(
    track.children,
    (child) => (child as HTMLElement).offsetLeft - track.offsetLeft,
  ).filter((edge) => edge <= max);
  if (edges.length === 0) return Math.min(max, Math.max(0, wanted));

  let target = edges.reduce((best, edge) =>
    Math.abs(edge - wanted) < Math.abs(best - wanted) ? edge : best,
  );
  const snapDistance = track.clientWidth * END_SNAP_RATIO;
  if (direction === 1) {
    if (target <= track.scrollLeft + EDGE_TOLERANCE) {
      target =
        edges.find((edge) => edge > track.scrollLeft + EDGE_TOLERANCE) ?? max;
    }
    if (max - target < snapDistance) target = max;
  } else {
    if (target >= track.scrollLeft - EDGE_TOLERANCE) {
      target =
        [...edges]
          .reverse()
          .find((edge) => edge < track.scrollLeft - EDGE_TOLERANCE) ?? 0;
    }
    if (target < snapDistance) target = 0;
  }
  return target;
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

export function clipPathFor(
  width: number,
  height: number,
  top: number,
  bottom: number,
  r: number,
): string {
  return `path("${[
    `M0 0H${width}V${top}`,
    cornerSvg(r, (p) => ({ x: width - p.x, y: top + p.y }), false),
    cornerSvg(r, (p) => ({ x: width - p.x, y: bottom - p.y }), true),
    `L${width} ${bottom}V${height}H0V${bottom}`,
    cornerSvg(r, (p) => ({ x: p.x, y: bottom - p.y }), false),
    cornerSvg(r, (p) => ({ x: p.x, y: top + p.y }), true),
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
  const room = 2 * (1 + SMOOTHING);
  const r = Math.min(radius, (bottom - top) / room, width / room);
  if (!(r > 0) || width === 0) return null;
  return clipPathFor(width, height, top, bottom, r);
}

function syncScroll(
  el: HTMLDivElement | null,
  onNearEnd: (() => void) | undefined,
  setScroll: (next: (previous: ScrollState) => ScrollState) => void,
): void {
  if (!el) return;
  const isNearEnd =
    el.clientWidth > 0 &&
    el.scrollLeft + el.clientWidth * NEAR_END_VIEWPORTS >= el.scrollWidth;
  if (isNearEnd) onNearEnd?.();
  const next = readScroll(el);
  setScroll((previous) =>
    previous.left === next.left && previous.right === next.right
      ? previous
      : next,
  );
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
    };
    const onClickCapture = (event: MouseEvent) => {
      if (!dragged) return;
      event.preventDefault();
      event.stopPropagation();
      dragged = false;
    };

    track.addEventListener("pointerdown", onDown);
    track.addEventListener("click", onClickCapture, true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      track.removeEventListener("pointerdown", onDown);
      track.removeEventListener("click", onClickCapture, true);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [ref]);
}

interface RackProps {
  children: ReactNode;
  className?: string;
  classNames: { arrow?: string; root?: string; slide?: string; track?: string };
  glide: CarouselGlide;
  label?: string;
  onNearEnd?: () => void;
  part: string;
}

function Rack({
  children,
  className,
  classNames,
  glide,
  label,
  onNearEnd,
  part,
}: RackProps) {
  const track = useRef<HTMLDivElement>(null);
  const stopGlide = useRef<(() => void) | null>(null);
  const [scroll, setScroll] = useState<ScrollState>({
    left: false,
    right: false,
  });
  const nearEnd = useRef(onNearEnd);
  useDragScroll(track);

  useEffect(() => {
    nearEnd.current = onNearEnd;
  });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const sync = () => syncScroll(el, nearEnd.current, setScroll);
    const clip = () => {
      el.style.clipPath = rackClip(el, FRAME) ?? "";
    };
    if (typeof ResizeObserver === "undefined") {
      sync();
      clip();
      return;
    }
    const observer = new ResizeObserver(() => {
      sync();
      clip();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [children]);

  const stop = () => {
    stopGlide.current?.();
    stopGlide.current = null;
  };

  const scrollBy = (direction: -1 | 1) => {
    const el = track.current;
    if (!el) return;
    const target = glideTarget(el, direction);
    stop();
    stopGlide.current = glide(el, target) ?? null;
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
        onPointerDown={stop}
        onScroll={() => syncScroll(track.current, nearEnd.current, setScroll)}
        onTouchStart={stop}
        onWheel={stop}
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
            tabIndex={visible ? 0 : -1}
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
  const glide = usePan();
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
        glide={glide}
        part={part}
      />
    </div>
  );
}
