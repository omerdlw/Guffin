"use client";

import {
  type JSX,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Icon } from "@/design/primitives/icon";
import {
  DRAG_SLOP,
  drive,
  FEEL,
  type Goal,
  motionTint,
  reducedMotion,
  showGlass,
  spring,
  SWELL_MAX,
  swellBox,
  thumbTransform,
  tintFor,
} from "@/design/liquid-glass.theme";
import { cn } from "@/design/tokens/recipe";
import { SKELETON } from "@/design/primitives/skeleton";
import { SurfaceToolbar } from "@/design/dock/surface";
import { clamp } from "@/motion/core/math";

interface SegmentedItem<K extends string> {
  count?: number;
  disabled?: boolean;
  icon?: string;
  key: K;
  label: ReactNode;
}

interface SegmentedProps<K extends string> {
  ariaLabel?: string;
  className?: string;
  items: readonly SegmentedItem<K>[];
  onChange: (key: K) => void;
  value: K;
  width?: "fit" | "fill";
}

interface Box {
  left: number;
  width: number;
}

const STRIDE = 2600;
const SWELL_X = 0.12;
const SWELL_Y = 0.36;

function nearest(boxes: readonly Box[], centre: number) {
  let best = 0;
  let distance = Infinity;
  boxes.forEach((box, index) => {
    const d = Math.abs(box.left + box.width / 2 - centre);
    if (d < distance) {
      distance = d;
      best = index;
    }
  });
  return best;
}

export function Segmented<K extends string>({
  ariaLabel,
  className,
  items,
  onChange,
  value,
  width = "fit",
}: SegmentedProps<K>) {
  const root = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);
  const [lit, setLit] = useState<number | null>(null);
  const [overflow, setOverflow] = useState(false);

  const chosenIndex = Math.max(
    0,
    items.findIndex((item) => item.key === value),
  );

  const latest = useRef({ chosenIndex, items, onChange });
  useLayoutEffect(() => {
    latest.current = { chosenIndex, items, onChange };
  });

  const engine = useRef<{
    down: (event: PointerEvent<HTMLDivElement>) => void;
    move: (event: PointerEvent<HTMLDivElement>) => void;
    up: (event: PointerEvent<HTMLDivElement>, cancel: boolean) => void;
    wake: () => void;
  } | null>(null);

  useEffect(() => {
    const list = root.current;
    const chosenFill = pill.current;
    const glass = lens.current;
    if (!list || !chosenFill || !glass) return;
    const reduced = reducedMotion();

    let boxes: Box[] = [];
    let measured = false;
    let thumbHeight = 0;
    const x = spring();
    const w = spring();
    const amount = spring();
    const stretch = spring();

    let target = latest.current.chosenIndex;
    let pressed = false;
    let dragging = false;
    let trip = false;
    let grab = 0;
    let startX = 0;
    let pointerX = 0;
    let tapped = -1;
    let shownLit: number | null = null;
    let pointer: number | null = null;

    const local = (clientX: number) =>
      clientX - list.getBoundingClientRect().left + list.scrollLeft;

    const reveal = (smooth: boolean) => {
      const chosen = boxes[target];
      if (!chosen || list.scrollWidth <= list.clientWidth) return;
      const view = list.clientWidth;
      const left = list.scrollLeft;
      if (chosen.left >= left && chosen.left + chosen.width <= left + view) {
        return;
      }
      list.scrollTo({
        left: chosen.left - (view - chosen.width) / 2,
        behavior: smooth && !reduced.matches ? "smooth" : "instant",
      });
    };

    const goals = (): Goal[] => {
      const chosen = boxes[target];
      if (!chosen) return [];
      let tx = chosen.left;
      let tw = chosen.width;
      if (dragging) {
        const first = boxes[0]!;
        const end = boxes[boxes.length - 1]!;
        tw = boxes[nearest(boxes, x.x + w.x / 2)]!.width;
        tx = clamp(pointerX - grab, first.left, end.left + end.width - tw);
      }
      if (Math.abs(x.x - tx) < 1.5 && Math.abs(w.x - tw) < 1.5) trip = false;
      const on = pressed || dragging || trip;
      return [
        [x, tx, dragging ? FEEL.drag : FEEL.slide],
        [w, tw, dragging ? FEEL.drag : FEEL.slide],
        [amount, on ? 1 : 0, on ? FEEL.glassOn : FEEL.glassOff],
        [stretch, clamp(Math.abs(x.v) / STRIDE, 0, 0.16), FEEL.jelly],
      ];
    };

    const draw = () => {
      const g = clamp(amount.x, 0, 1);
      const across = Math.max(w.x, 1);
      const tall = Math.max(thumbHeight, 1);
      const sx =
        1 + Math.min((SWELL_X * g + stretch.x) * across, SWELL_MAX) / across;
      const sy =
        1 + Math.min(SWELL_Y * g * tall, SWELL_MAX) / tall - stretch.x * 0.6;
      const width = `${w.x.toFixed(2)}px`;
      const transform = thumbTransform(x.x, sx, sy);
      chosenFill.style.visibility = "visible";
      chosenFill.style.width = width;
      chosenFill.style.transform = transform;
      chosenFill.style.opacity = (1 - g).toFixed(3);
      swellBox(glass, x.x, w.x, thumbHeight, sx, sy);
      showGlass(glass, g);
      glass.style.backgroundColor = tintFor(motionTint(x.v, STRIDE));
      const next = dragging ? nearest(boxes, x.x + w.x / 2) : null;
      if (next !== shownLit) {
        shownLit = next;
        setLit(next);
      }
    };

    const motion = drive(goals, draw, () => reduced.matches);

    const measure = () => {
      boxes = Array.from(
        list.querySelectorAll<HTMLElement>('[role="tab"]'),
        (tab) => ({ left: tab.offsetLeft, width: tab.offsetWidth }),
      );
      thumbHeight = chosenFill.offsetHeight;
      setOverflow(list.scrollWidth > list.clientWidth + 1);
      const chosen = boxes[target];
      if (!chosen) return;
      if (!dragging) {
        x.x = chosen.left;
        w.x = chosen.width;
        x.v = w.v = 0;
      }
      if (!measured) {
        measured = true;
        setReady(true);
      }
      draw();
      reveal(false);
      motion.wake();
    };

    const sizes = new ResizeObserver(measure);
    sizes.observe(list);
    for (const tab of list.querySelectorAll('[role="tab"]')) {
      sizes.observe(tab);
    }

    engine.current = {
      down(event) {
        if (event.button !== 0 || !boxes.length || pointer !== null) return;
        pointer = event.pointerId;
        const at = local(event.clientX);
        startX = at;
        pointerX = at;
        const tab = (event.target as Element).closest('[role="tab"]');
        tapped = tab
          ? Array.from(list.querySelectorAll('[role="tab"]')).indexOf(tab)
          : -1;
        pressed = at >= x.x && at <= x.x + w.x;
        grab = pressed ? at - x.x : w.x / 2;
        list.setPointerCapture(event.pointerId);
        motion.wake();
      },
      move(event) {
        if (event.pointerId !== pointer) return;
        pointerX = local(event.clientX);
        if (!dragging && Math.abs(pointerX - startX) > DRAG_SLOP) {
          dragging = true;
        }
        if (dragging) motion.wake();
      },
      up(event, cancel) {
        if (event.pointerId !== pointer) return;
        pointer = null;
        if (list.hasPointerCapture(event.pointerId)) {
          list.releasePointerCapture(event.pointerId);
        }
        const { items: options, onChange: choose } = latest.current;
        const picked = cancel
          ? -1
          : dragging
            ? nearest(boxes, x.x + w.x / 2)
            : tapped;
        trip = dragging;
        pressed = false;
        dragging = false;
        const item = options[picked];
        if (item && !item.disabled) {
          if (picked !== target) trip = true;
          target = picked;
          choose(item.key);
          reveal(true);
        }
        motion.wake();
      },
      wake() {
        if (latest.current.chosenIndex !== target) trip = true;
        target = latest.current.chosenIndex;
        reveal(true);
        motion.wake();
      },
    };

    return () => {
      sizes.disconnect();
      motion.stop();
      engine.current = null;
    };
  }, [items.length]);

  useEffect(() => {
    engine.current?.wake();
  }, [chosenIndex]);

  const select = (index: number) => {
    const item = items[index];
    if (item && !item.disabled && item.key !== value) onChange(item.key);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    for (
      let index = chosenIndex + step;
      index >= 0 && index < items.length;
      index += step
    ) {
      if (items[index]!.disabled) continue;
      select(index);
      root.current
        ?.querySelectorAll<HTMLElement>('[role="tab"]')
        [index]?.focus();
      return;
    }
  };

  if (items.length === 0) return null;
  const shown = lit ?? chosenIndex;

  return (
    <div
      aria-label={ariaLabel}
      className={cn(
        "choreo-segmented liquid-control liquid-touch relative h-control-sm max-w-full items-stretch gap-0.5 rounded-full bg-fill p-0.5 ring-1 ring-border ring-inset select-none",
        width === "fill" ? "flex w-full" : "inline-flex w-fit",
        overflow
          ? "touch-pan-x touch-pan-y overflow-x-auto scrollbar-none"
          : "touch-pan-y",
        className,
      )}
      onKeyDown={onKeyDown}
      onLostPointerCapture={(event) => engine.current?.up(event, false)}
      onPointerCancel={(event) => engine.current?.up(event, true)}
      onPointerDown={(event) => engine.current?.down(event)}
      onPointerMove={(event) => engine.current?.move(event)}
      onPointerUp={(event) => engine.current?.up(event, false)}
      ref={root}
      role="tablist"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-full bg-accent-fill shadow-(--liquid-well-shadow)"
        ref={pill}
        style={{ visibility: "hidden" }}
      />
      {items.map((item, index) => {
        const active = index === chosenIndex;
        return (
          <button
            aria-selected={active}
            className={cn(
              width === "fill" && "flex-1",
              "ui-fade relative inline-flex min-w-fit cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 text-footnote font-medium whitespace-nowrap outline-none disabled:cursor-not-allowed disabled:opacity-50",
              index === shown
                ? "font-semibold text-content"
                : "text-content-secondary",
              active &&
                !ready &&
                "bg-accent-fill shadow-(--liquid-well-shadow)",
            )}
            data-cursor="point"
            disabled={item.disabled}
            key={item.key}
            onClick={(event) => {
              if (event.detail === 0) select(index);
            }}
            role="tab"
            tabIndex={active ? 0 : -1}
            type="button"
          >
            {item.icon ? (
              <Icon
                className="center size-3 text-(length:--text-footnote)"
                icon={item.icon}
                size={12}
              />
            ) : null}
            <span className="grid">
              <span
                aria-hidden="true"
                className="invisible col-start-1 row-start-1 font-semibold"
              >
                {item.label}
              </span>
              <span className="col-start-1 row-start-1">{item.label}</span>
            </span>
            {item.count !== undefined && item.count > 0 ? (
              <span
                className={cn(
                  "font-medium tabular-nums",
                  index === shown
                    ? "text-content-secondary"
                    : "text-content-tertiary",
                )}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
      <span
        aria-hidden="true"
        className="liquid liquid-clear pointer-events-none absolute top-0.5 left-0 z-10 rounded-full [--liquid-tint:var(--liquid-tint-chosen)] [--rim-key:var(--rim-chosen-key)] [--rim-fill:var(--rim-chosen-fill)] [--rim-shade:var(--rim-chosen-shade)]"
        data-glint="chosen"
        ref={lens}
        style={{ opacity: 0, visibility: "hidden" }}
      />
    </div>
  );
}

export function SurfaceSegmented<K extends string>({
  className,
  items,
  stacked,
  trailing,
  ...props
}: Omit<SegmentedProps<K>, "width"> & {
  stacked?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <SurfaceToolbar stacked={stacked}>
      <div className="flex w-full min-w-0 items-center gap-1.5">
        <Segmented
          className={cn("min-w-0 flex-1", className)}
          items={items.map(({ icon: _icon, ...item }) => item)}
          width="fill"
          {...props}
        />
        {trailing ? (
          <div className="flex shrink-0 items-center gap-1.5">{trailing}</div>
        ) : null}
      </div>
    </SurfaceToolbar>
  );
}

export function SegmentedSkeleton({
  chosen = 0,
  className,
  labels,
  size = "sm",
}: {
  chosen?: number;
  className?: string;
  labels: readonly string[];
  size?: "md" | "sm";
}): JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={cn(
        SKELETON.soft,
        "inline-flex w-fit max-w-full shrink-0 items-stretch gap-0.5 rounded-full p-0.5 select-none",
        size === "sm" ? "h-control-sm" : "h-control-md",
        className,
      )}
    >
      {labels.map((label, index) => (
        <span
          className={cn(
            "inline-flex min-w-fit items-center justify-center rounded-full font-semibold whitespace-nowrap text-transparent",
            size === "sm" ? "px-3.5 text-footnote" : "px-4 text-body",
            index === chosen && SKELETON.block,
          )}
          key={label}
        >
          {label}
        </span>
      ))}
    </span>
  );
}
