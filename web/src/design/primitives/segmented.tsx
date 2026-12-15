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
  glassThumb,
  type Goal,
  LENS_SCALE,
  motionTint,
  reducedMotion,
  spring,
  THUMB_SWELL,
  thumbTransform,
  thumbTurnsToGlass,
  tintFor,
} from "@/design/liquid-glass.theme";
import { useGlassThumb } from "@/design/primitives/glass-thumb";
import { CONTROL_BOX, type ControlSize } from "@/design/tokens/shape";
import { cn } from "@/design/tokens/recipe";
import { SKELETON } from "@/design/primitives/skeleton";
import { SurfaceToolbar } from "@/design/dock/surface";
import { clamp } from "@/motion/core/math";
import { cursorProps } from "@/motion/effects/cursor-props";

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
/*
 * How a held thumb swells as it turns to glass: as tall as the switch's knob
 * grows, a little less across, and never more than THUMB_SWELL pixels, so a
 * wide segment does not balloon and no swell clip cuts it.
 */
const SWELL_X = 0.2;
const SWELL_Y = LENS_SCALE - 1;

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
      const glassy = glassThumb(glass);
      // Where the thumb cannot turn to glass it stays the solid pill.
      const turns = thumbTurnsToGlass();
      /** The width the thumb is headed for: the lens is laid out at it. */
      let resting = 0;
      let shown = false;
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
        // The lens lives outside the scrolling row, so it follows the scroll.
        const scrolled = list.scrollLeft;
        const g = clamp(amount.x, 0, 1);
        const across = Math.max(w.x, 1);
        const tall = Math.max(thumbHeight, 1);
        const sx =
          1 +
          Math.min((SWELL_X * g + stretch.x) * across, THUMB_SWELL) / across;
        const sy =
          1 +
          Math.min(SWELL_Y * g * tall, THUMB_SWELL) / tall -
          stretch.x * 0.6;
        chosenFill.style.visibility = "visible";
        chosenFill.style.width = `${w.x.toFixed(2)}px`;
        chosenFill.style.transform = thumbTransform(x.x, sx, sy);
        chosenFill.style.opacity = (1 - g).toFixed(3);
        const up = g > 0.004;
        if (up !== shown)
          glass.style.visibility = (shown = up) ? "visible" : "hidden";
        if (up) {
          const [width, height] = [across * sx, tall * sy];
          glassy.lay(resting || across, tall);
          glassy.place(
            x.x - scrolled - (width - across) / 2,
            -(height - tall) / 2,
            width,
            height,
          );
          glassy.tint(tintFor(motionTint(x.v, STRIDE)));
        }
        glassy.glass(g);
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
      list.addEventListener("scroll", draw, { passive: true });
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
          resting = tw;
          const on = turns && (held.pressed || held.dragging || held.trip);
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
          // Any press lights the thumb, as the switch's knob does; a press
          // on the thumb itself keeps its grip where the finger landed.
          held.pressed = true;
          grab = at >= x.x && at <= x.x + w.x ? at - x.x : w.x / 2;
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
        stop: () => {
          sizes.disconnect();
          list.removeEventListener("scroll", draw);
        },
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
      "choreo-segmented glass-control liquid-touch relative max-w-full min-w-0 items-stretch gap-0.5 rounded-full bg-fill p-0.5 select-none",
      box.height,
      width === "fill" ? "flex w-full" : "inline-flex w-fit",
      overflow
        ? "touch-pan-x touch-pan-y overflow-x-auto scrollbar-none"
        : "touch-pan-y",
      className,
    ),
    ref: root,
  };
  // The wrapper holds the place in the layout and the lens above the row, so
  // neither the row's scroll nor a dock's edge cuts the glass.
  const frame = cn(
    "relative max-w-full min-w-0",
    width === "fill" ? "flex w-full" : "inline-flex w-fit",
  );

  const segment = (item: SegmentedItem<K>, index: number) => ({
    className: cn(
      width === "fill" && "flex-1",
      "ui-fade relative inline-flex min-w-fit cursor-pointer items-center justify-center rounded-full font-medium whitespace-nowrap data-disabled:cursor-not-allowed data-disabled:opacity-50",
      box.gap,
      box.px,
      box.text,
      index === shown ? "text-content" : "text-content-secondary",
      index === chosenIndex && !ready && "bg-accent-fill",
    ),
    ...cursorProps({ mode: "point" }),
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
      <span>{item.label}</span>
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
    </>
  );

  // Above the row, so neither its scroll nor a dock's edge cuts the glass.
  const glassLens = (
    <span
      aria-hidden="true"
      className="glass-lens glass-thumb glass-thumb-fade tint-chosen pointer-events-none absolute top-0.5 left-0 z-10 rounded-full"
      ref={lens}
      style={{ visibility: "hidden" }}
    />
  );

  const choose = (next: unknown) => {
    if (next !== value) onChange(next as K);
  };
  const current = items[chosenIndex]?.key;

  return kind === "view" ? (
    <Tabs.Root className="contents" onValueChange={choose} value={current}>
      <div className={frame}>
        <Tabs.List activateOnFocus {...listProps}>
          {track}
        </Tabs.List>
        {glassLens}
      </div>
    </Tabs.Root>
  ) : (
    <div className={frame}>
      <RadioGroup onValueChange={choose} value={current} {...listProps}>
        {track}
      </RadioGroup>
      {glassLens}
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
  size?: ControlSize;
}): JSX.Element {
  // The live control's box, so the page does not move when it arrives.
  const box = CONTROL_BOX[size];
  return (
    <span
      aria-hidden="true"
      className={cn(
        SKELETON.soft,
        "inline-flex w-fit max-w-full shrink-0 items-stretch gap-0.5 rounded-full p-0.5 select-none",
        box.height,
        className,
      )}
    >
      {labels.map((label, index) => (
        <span
          className={cn(
            "inline-flex min-w-fit items-center justify-center rounded-full font-medium whitespace-nowrap text-transparent",
            box.px,
            box.text,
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
