"use client";

import {
  type JSX,
  type MouseEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { BaseUIEvent } from "@base-ui/react/types";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Tabs } from "@base-ui/react/tabs";
import { Icon } from "@/design/primitives/icon";
import {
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
import { useGlassThumb } from "@/design/primitives/glass-thumb";
import { CONTROL_BOX, type ControlSize } from "@/design/tokens/shape";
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
  /** "view" switches what is shown (tabs); "value" sets a value (radios). */
  kind?: "view" | "value";
  onChange: (key: K) => void;
  size?: ControlSize;
  value: K;
  width?: "fit" | "fill";
}

interface Box {
  left: number;
  width: number;
}

const ITEM = '[role="tab"], [role="radio"]';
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
  kind = "view",
  onChange,
  size = "sm",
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

  const pointer = useGlassThumb(
    root,
    ({ held, wake }, list) => {
      const chosenFill = pill.current;
      const glass = lens.current;
      if (!chosenFill || !glass) return null;
      const reduced = reducedMotion();
      const tabs = () => Array.from(list.querySelectorAll<HTMLElement>(ITEM));

      let boxes: Box[] = [];
      let measured = false;
      let thumbHeight = 0;
      /*
       * Whether the row scrolls, and how wide it shows, as last measured: a
       * row that fits has nothing to reveal, and is not asked again. Asking
       * in the effect after a choice lays the whole new page out mid-commit.
       */
      let scrolls = false;
      let view = 0;
      const x = spring();
      const w = spring();
      const amount = spring();
      const stretch = spring();

      let target = latest.current.chosenIndex;
      let grab = 0;
      let tapped = -1;
      let shownLit: number | null = null;

      const reveal = (smooth: boolean) => {
        const chosen = boxes[target];
        if (!chosen || !scrolls) return;
        const left = list.scrollLeft;
        if (chosen.left >= left && chosen.left + chosen.width <= left + view) {
          return;
        }
        list.scrollTo({
          left: chosen.left - (view - chosen.width) / 2,
          behavior: smooth && !reduced.matches ? "smooth" : "instant",
        });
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
        const next = held.dragging ? nearest(boxes, x.x + w.x / 2) : null;
        if (next !== shownLit) {
          shownLit = next;
          setLit(next);
        }
      };

      const measure = () => {
        /* Every read first, then the writes: one layout, not one per write. */
        boxes = tabs().map((tab) => ({
          left: tab.offsetLeft,
          width: tab.offsetWidth,
        }));
        thumbHeight = chosenFill.offsetHeight;
        const scrollWidth = list.scrollWidth;
        view = list.clientWidth;
        scrolls = scrollWidth > view;
        setOverflow(scrollWidth > view + 1);
        const chosen = boxes[target];
        if (!chosen) return;
        if (!held.dragging) {
          x.x = chosen.left;
          w.x = chosen.width;
          x.v = w.v = 0;
        }
        if (!measured) {
          measured = true;
          setReady(true);
        }
        reveal(false);
        draw();
        wake();
      };

      const sizes = new ResizeObserver(measure);
      sizes.observe(list);
      for (const tab of tabs()) sizes.observe(tab);

      return {
        draw,
        goals: (): Goal[] => {
          const chosen = boxes[target];
          if (!chosen) return [];
          let tx = chosen.left;
          let tw = chosen.width;
          if (held.dragging) {
            const first = boxes[0]!;
            const end = boxes[boxes.length - 1]!;
            tw = boxes[nearest(boxes, x.x + w.x / 2)]!.width;
            tx = clamp(
              held.pointerX - grab,
              first.left,
              end.left + end.width - tw,
            );
          }
          if (Math.abs(x.x - tx) < 1.5 && Math.abs(w.x - tw) < 1.5) {
            held.trip = false;
          }
          const on = held.pressed || held.dragging || held.trip;
          return [
            [x, tx, held.dragging ? FEEL.drag : FEEL.slide],
            [w, tw, held.dragging ? FEEL.drag : FEEL.slide],
            [amount, on ? 1 : 0, on ? FEEL.glassOn : FEEL.glassOff],
            [stretch, clamp(Math.abs(x.v) / STRIDE, 0, 0.16), FEEL.jelly],
          ];
        },
        local: (clientX) =>
          clientX - list.getBoundingClientRect().left + list.scrollLeft,
        press: (at, element) => {
          if (!boxes.length) return false;
          const tab = element.closest<HTMLElement>(ITEM);
          tapped = tab ? tabs().indexOf(tab) : -1;
          held.pressed = at >= x.x && at <= x.x + w.x;
          grab = held.pressed ? at - x.x : w.x / 2;
          return true;
        },
        release: (cancel) => {
          const { items: options, onChange: choose } = latest.current;
          const picked = cancel
            ? -1
            : held.dragging
              ? nearest(boxes, x.x + w.x / 2)
              : tapped;
          held.trip = held.dragging;
          const item = options[picked];
          if (item && !item.disabled) {
            if (picked !== target) held.trip = true;
            target = picked;
            if (picked !== latest.current.chosenIndex) choose(item.key);
            reveal(true);
          }
        },
        sync: () => {
          if (latest.current.chosenIndex !== target) held.trip = true;
          target = latest.current.chosenIndex;
          reveal(true);
        },
        stop: () => sizes.disconnect(),
      };
    },
    { chosen: chosenIndex, count: items.length },
  );

  if (items.length === 0) return null;
  const shown = lit ?? chosenIndex;
  const box = CONTROL_BOX[size];

  const listProps = {
    ...pointer,
    "aria-label": ariaLabel,
    className: cn(
      "choreo-segmented glass-control liquid-touch relative max-w-full items-stretch gap-0.5 rounded-full bg-fill p-0.5 ring-1 ring-border ring-inset select-none",
      box.height,
      width === "fill" ? "flex w-full" : "inline-flex w-fit",
      overflow
        ? "touch-pan-x touch-pan-y overflow-x-auto scrollbar-none"
        : "touch-pan-y",
      className,
    ),
    ref: root,
  };

  const segment = (item: SegmentedItem<K>, index: number) => ({
    className: cn(
      width === "fill" && "flex-1",
      "ui-fade relative inline-flex min-w-fit cursor-pointer items-center justify-center rounded-full font-medium whitespace-nowrap data-disabled:cursor-not-allowed data-disabled:opacity-50",
      box.gap,
      box.px,
      box.text,
      index === shown ? "font-semibold text-content" : "text-content-secondary",
      index === chosenIndex && !ready && "bg-accent-fill",
    ),
    "data-cursor": "point",
    disabled: item.disabled,
    // A pointer's choice is made by the thumb on release.
    onClick: (event: BaseUIEvent<MouseEvent>) => {
      if (event.detail !== 0) event.preventBaseUIHandler();
    },
    // A press must not focus the segment: focus chooses, and the choice
    // belongs to the release.
    onMouseDown: (event: MouseEvent) => event.preventDefault(),
    value: item.key,
  });

  const content = (item: SegmentedItem<K>, index: number) => (
    <>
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
    </>
  );

  const track = (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-full bg-accent-fill"
        ref={pill}
        style={{ visibility: "hidden" }}
      />
      {items.map((item, index) =>
        kind === "view" ? (
          <Tabs.Tab key={item.key} {...segment(item, index)}>
            {content(item, index)}
          </Tabs.Tab>
        ) : (
          <Radio.Root
            key={item.key}
            nativeButton
            render={<button type="button" />}
            // Base UI moves the tab stop on focus only; a choice made by
            // the thumb has to move it too.
            tabIndex={index === chosenIndex ? 0 : -1}
            {...segment(item, index)}
          >
            {content(item, index)}
          </Radio.Root>
        ),
      )}
      <span
        aria-hidden="true"
        className="glass-lens pointer-events-none absolute top-0.5 left-0 z-10 rounded-full [--glass-tint:color-mix(in_oklab,var(--color-accent)_calc(var(--ambient-presence,0)*17%+3%),transparent)] [--glass-rim:2.2]"
        ref={lens}
        style={{ opacity: 0, visibility: "hidden" }}
      />
    </>
  );

  const choose = (next: unknown) => {
    if (next !== value) onChange(next as K);
  };
  const current = items[chosenIndex]?.key;

  return kind === "view" ? (
    <Tabs.Root className="contents" onValueChange={choose} value={current}>
      <Tabs.List activateOnFocus {...listProps}>
        {track}
      </Tabs.List>
    </Tabs.Root>
  ) : (
    <RadioGroup onValueChange={choose} value={current} {...listProps}>
      {track}
    </RadioGroup>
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
