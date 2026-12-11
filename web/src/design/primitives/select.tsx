"use client";

import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useEscapeKey, useScrollLock } from "@omerdlw/base-framework/hooks";
import { CONTROL_BOX, type ControlSize } from "@/design/tokens/shape";
import { SHELL } from "@/design/tokens/tones";
import {
  DRAG_SLOP,
  drive,
  FEEL,
  type Goal,
  handoffIn,
  handoffOut,
  handoffRow,
  motionTint,
  reducedMotion,
  showGlass,
  spring,
  tintFor,
} from "@/design/liquid-glass.theme";
import { cn, recipe, type RecipeProps } from "@/design/tokens/recipe";
import { tone } from "@/design/tokens/motion";
import { clamp } from "@/motion/core/math";
import { Icon } from "@/design/primitives/icon";

const glyph16 = "size-4 text-[16px]";

const SIZES = ["xs", "sm", "md", "lg"] as const;

const box = (size: ControlSize) => {
  const { height, px, gap, text } = CONTROL_BOX[size];
  return [height, px, gap, text].join(" ");
};

export const SELECT = {
  root: recipe({
    base: "relative inline-flex w-full flex-col gap-1.5",
  }),
  trigger: recipe({
    base: [
      "ui-fade glass-control liquid-touch liquid-field group relative flex w-full items-center justify-between bg-fill text-left text-content ring-1 ring-border ring-inset",
      "hover:bg-fill-hover hover:ring-border-strong aria-expanded:bg-fill-hover aria-expanded:ring-border-control",
      "disabled:cursor-not-allowed disabled:opacity-50",
      "",
    ],
    variants: {
      size: {
        xs: box("xs"),
        sm: box("sm"),
        md: box("md"),
        lg: box("lg"),
      },
      shape: { card: "", pill: "rounded-full" },
    },
    compoundVariants: SIZES.map((size) => ({
      shape: "card" as const,
      size,
      class: CONTROL_BOX[size].radius,
    })),
    defaultVariants: { shape: "card", size: "md" },
  }),
  value: recipe({
    base: "flex min-w-0 items-center gap-2 truncate",
  }),
  label: recipe({ base: "truncate" }),
  placeholder: recipe({
    base: "truncate text-content-tertiary group-hover:text-content-secondary group-aria-expanded:text-content-secondary",
  }),
  chevron: recipe({
    base: [
      "shrink-0 text-content-tertiary group-hover:text-content-secondary group-aria-expanded:text-content",
      glyph16,
      "",
    ],
  }),
  menu: recipe({
    base: [
      // eslint-disable-next-line no-restricted-syntax -- Z_INDEX.SELECT
      "ui-motion fixed top-0 left-0 z-150 overflow-hidden [--glass-bezel:16]",
      SHELL,
    ],
    variants: {
      size: { xs: "", sm: "", md: "", lg: "" },
      shape: { card: "rounded-card", pill: "" },
    },
    compoundVariants: [
      { shape: "pill", size: "xs", class: "rounded-card" },
      { shape: "pill", size: "lg", class: "rounded-panel" },
      { shape: "pill", size: "sm", class: "rounded-card" },
      { shape: "pill", size: "md", class: "rounded-panel" },
    ],
    defaultVariants: { shape: "card", size: "md" },
  }),
  option: recipe({
    base: [
      "relative isolate flex cursor-pointer items-center justify-between gap-2.5 text-content-secondary select-none",
      "data-highlighted:text-content aria-selected:text-content aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
    ],
    variants: {
      size: {
        xs: "py-1 pr-2 pl-7 text-caption",
        sm: "py-1.5 pr-2.5 pl-7.5 text-footnote",
        md: "py-2 pr-3 pl-8 text-body",
        lg: "py-2.5 pr-3.5 pl-9 text-callout",
      },
      shape: { card: "", pill: "" },
    },
    compoundVariants: [
      { shape: "card", size: "xs", class: "rounded-thumb" },
      { shape: "card", size: "lg", class: "rounded-inset" },
      { shape: "pill", size: "xs", class: "rounded-full" },
      { shape: "pill", size: "lg", class: "rounded-full" },
      { shape: "card", size: "sm", class: "rounded-tile" },
      { shape: "card", size: "md", class: "rounded-inset" },
      { shape: "pill", size: "sm", class: "rounded-full" },
      { shape: "pill", size: "md", class: "rounded-full" },
    ],
    defaultVariants: { shape: "card", size: "md" },
  }),
  highlight: recipe({
    base: "pointer-events-none absolute top-0 left-0 bg-fill-hover",
  }),
  optionBody: recipe({
    base: "relative z-10 flex min-w-0 items-center gap-2.5",
  }),
  text: recipe({ base: "flex min-w-0 flex-col" }),
  description: recipe({
    base: "truncate text-footnote text-content-tertiary",
  }),
  icon: recipe({
    base: ["ui-glyph shrink-0 text-content-secondary", glyph16],
  }),
  check: recipe({
    base: [
      "absolute top-1/2 left-2 z-10 shrink-0 -translate-y-1/2 text-content",
      glyph16,
    ],
  }),
  empty: recipe({
    base: "px-3 py-2 text-center text-footnote text-content-tertiary",
  }),
} as const;

const CHEVRON = "solar:chevrons-up-down-bold";
const SELECTED = "solar:check-bold";
const PLACEHOLDER = "Select an option...";
const EMPTY = "No options available";

interface SelectOption<T extends string = string> {
  description?: ReactNode;
  disabled?: boolean;
  icon?: string;
  label: ReactNode;
  value: T;
}

type SelectVariants = RecipeProps<typeof SELECT.trigger> &
  RecipeProps<typeof SELECT.menu> &
  RecipeProps<typeof SELECT.option>;

interface SelectProps<T extends string = string> extends SelectVariants {
  ariaLabel?: string;
  className?: string;
  classNames?: Partial<Record<keyof typeof SELECT | "content", string>>;
  collisionPadding?: number;
  defaultValue?: T;
  disabled?: boolean;
  empty?: ReactNode;
  name?: string;
  onChange?: (value: T, option: SelectOption<T>) => void;
  options: readonly SelectOption<T>[];
  placeholder?: ReactNode;
  value?: T;
}

const LEAVE = tone(12);
const STRIDE = 3000;
const SHELL_STRIDE = 4000;
const SWELL_X = 0.035;
const SWELL_Y = 0.3;

const NONE = -1;

const blurOf = (px: number) => (px < 0.05 ? "" : `blur(${px.toFixed(2)}px)`);

interface Edges {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

interface Row {
  disabled: boolean;
  height: number;
  top: number;
}

interface Controller {
  close: () => void;
  key: (event: KeyboardEvent<HTMLButtonElement>) => void;
  listDown: (event: PointerEvent<HTMLDivElement>) => void;
  listHover: (event: PointerEvent<HTMLDivElement>) => void;
  mounted: () => void;
  open: () => void;
  triggerDown: (event: PointerEvent<HTMLButtonElement>) => void;
}

function edgesOf(element: HTMLElement): Edges {
  const box = element.getBoundingClientRect();
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  const w = element.offsetWidth / 2;
  const h = element.offsetHeight / 2;
  return { bottom: cy + h, left: cx - w, right: cx + w, top: cy - h };
}

function rowAt(rows: readonly Row[], y: number) {
  let best = NONE;
  let distance = Infinity;
  rows.forEach((row, index) => {
    if (row.disabled) return;
    const d = Math.abs(row.top + row.height / 2 - y);
    if (d < distance) {
      distance = d;
      best = index;
    }
  });
  return best;
}

export function Select<T extends string = string>({
  ariaLabel,
  className,
  classNames = {},
  collisionPadding = 12,
  defaultValue,
  disabled,
  empty,
  name,
  onChange,
  options,
  placeholder,
  shape,
  size,
  value,
}: SelectProps<T>) {
  const listboxId = `select-listbox-${useId()}`;
  const [inner, setInner] = useState(defaultValue);
  const selected = value !== undefined ? value : inner;
  const selectedIndex = options.findIndex(
    (option) => option.value === selected,
  );
  const selectedOption = options[selectedIndex] ?? null;

  const [mounted, setMounted] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [lit, setLit] = useState(NONE);

  const trigger = useRef<HTMLButtonElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const engine = useRef<Controller | null>(null);
  const touched = useRef(false);

  const latest = useRef({
    collisionPadding,
    customWidth: Boolean(classNames.content),
    onChange,
    options,
    selectedIndex,
  });
  useLayoutEffect(() => {
    latest.current = {
      collisionPadding,
      customWidth: Boolean(classNames.content),
      onChange,
      options,
      selectedIndex,
    };
  });

  useEffect(() => {
    const reduced = reducedMotion();
    const top = spring();
    const bottom = spring();
    const left = spring();
    const right = spring();
    const reveal = spring();
    const y = spring();
    const h = spring();
    const amount = spring();
    const stretch = spring();

    let state: "closed" | "open" | "closing" = "closed";
    let from: Edges = { bottom: 0, left: 0, right: 0, top: 0 };
    let to: Edges = from;
    let up = false;
    let origin = "0 0";
    let rows: Row[] = [];
    let rowX = 0;
    let rowW = 0;
    let firstShown = 0;
    let items: HTMLElement[] = [];
    let looks: string[] = [];

    let target = NONE;
    let shownLit = NONE;
    let pointer: number | null = null;
    let fromTrigger = false;
    let pressed = false;
    let dragging = false;
    let canDrag = true;
    let tapped = NONE;
    let startX = 0;
    let startY = 0;
    let pointerX = 0;
    let pointerY = 0;

    const light = (index: number) => {
      if (index === shownLit) return;
      shownLit = index;
      setLit(index);
    };
    const aim = (index: number) => {
      target = index;
      light(index);
    };

    const inside = (cx: number, cy: number) =>
      cx >= to.left && cx <= to.right && cy >= to.top && cy <= to.bottom;
    const localY = (cy: number) => cy - to.top + (list.current?.scrollTop ?? 0);

    const goals = (): Goal[] => {
      const closing = state === "closing";
      const back = closing && handoffIn(reveal.x).opacity < 0.5;
      const edge = back ? from : to;
      const feel = closing ? FEEL.close : FEEL.open;
      const list: Goal[] = [
        [top, edge.top, feel],
        [bottom, edge.bottom, feel],
        [left, edge.left, feel],
        [right, edge.right, feel],
        [reveal, closing ? 0 : 1, closing ? LEAVE : FEEL.open],
      ];
      const row = rows[target];
      if (row) {
        let ty = row.top;
        if (dragging) {
          const first = rows[0]!;
          const last = rows[rows.length - 1]!;
          ty = clamp(
            localY(pointerY) - h.x / 2,
            first.top,
            last.top + last.height - h.x,
          );
        }
        const on = pressed || dragging;
        list.push(
          [y, ty, dragging ? FEEL.drag : FEEL.slide],
          [h, row.height, dragging ? FEEL.drag : FEEL.slide],
          [amount, on ? 1 : 0, on ? FEEL.glassOn : FEEL.glassOff],
          [stretch, clamp(Math.abs(y.v) / STRIDE, 0, 0.14), FEEL.jelly],
        );
      }
      return list;
    };

    const draw = () => {
      const box = shell.current;
      const menu = list.current;
      if (!box || !menu) return;
      const width = Math.max(1, right.x - left.x);
      const height = Math.max(1, bottom.x - top.x);
      const f = (n: number) => n.toFixed(2);
      box.style.visibility = "visible";
      box.style.width = `${f(width)}px`;
      box.style.height = `${f(height)}px`;
      box.style.transform = `translate(${f(left.x)}px, ${f(top.x)}px)`;
      let shown = 1;
      if (state === "closing") {
        const span = to.bottom - to.top - (from.bottom - from.top);
        const grown =
          span > 0 ? (height - (from.bottom - from.top)) / span : reveal.x;
        shown = clamp(grown * 4, 0, 1);
      }
      box.style.opacity = shown.toFixed(3);
      const speed = Math.max(Math.abs(top.v), Math.abs(bottom.v));
      box.style.backgroundColor = tintFor(motionTint(speed, SHELL_STRIDE));
      const button = trigger.current;
      if (button) button.style.opacity = (1 - shown).toFixed(3);

      const r = clamp(reveal.x, 0, 1);
      const still = reduced.matches;
      const face = ghost.current;
      if (face) {
        const out = handoffOut(r);
        face.style.opacity = out.opacity.toFixed(3);
        face.style.filter = blurOf(still ? 0 : out.blur);
      }
      menu.style.opacity = items.length ? "1" : handoffIn(r).opacity.toFixed(3);
      menu.style.transform = `scale(${(0.92 + 0.08 * r).toFixed(4)})`;
      menu.style.transformOrigin = origin;
      items.forEach((item, index) => {
        const arrive = still
          ? { opacity: r >= 1 ? 1 : 0, blur: 0 }
          : handoffRow(r, index, firstShown);
        const look = `${arrive.opacity.toFixed(3)}|${arrive.blur.toFixed(2)}`;
        if (looks[index] === look) return;
        looks[index] = look;
        item.style.opacity =
          arrive.opacity >= 1 ? "" : arrive.opacity.toFixed(3);
        item.style.filter = blurOf(arrive.blur);
      });

      const chosenFill = fill.current;
      const glass = lens.current;
      if (!chosenFill || !glass) return;
      if (!rows[target]) {
        chosenFill.style.visibility = "hidden";
        glass.style.visibility = "hidden";
        return;
      }
      const g = clamp(amount.x, 0, 1);
      const sx = 1 + SWELL_X * g - stretch.x * 0.3;
      const sy = 1 + SWELL_Y * g + stretch.x;
      chosenFill.style.visibility = "visible";
      chosenFill.style.width = `${f(rowW)}px`;
      chosenFill.style.height = `${f(h.x)}px`;
      chosenFill.style.transform = `translate(${f(rowX)}px, ${f(y.x)}px)`;
      chosenFill.style.opacity = (1 - g).toFixed(3);
      const lw = rowW * sx;
      const lh = h.x * sy;
      glass.style.width = `${f(lw)}px`;
      glass.style.height = `${f(lh)}px`;
      glass.style.transform = `translate(${f(rowX - (lw - rowW) / 2)}px, ${f(y.x - (lh - h.x) / 2)}px)`;
      showGlass(glass, g);
      glass.style.backgroundColor = tintFor(motionTint(y.v, STRIDE));
      if (dragging) light(rowAt(rows, y.x + h.x / 2));
    };

    const settle = () => {
      if (state === "closing") {
        state = "closed";
        trigger.current?.style.removeProperty("opacity");
        setMounted(false);
      }
    };

    const motion = drive(goals, draw, () => reduced.matches);
    const wake = () => motion.wake();
    const watchRest = () => {
      if (state !== "closing") return;
      const done =
        Math.abs(top.x - from.top) < 0.5 &&
        Math.abs(bottom.x - from.bottom) < 0.5 &&
        Math.abs(top.v) < 1 &&
        Math.abs(bottom.v) < 1;
      if (done) settle();
      else requestAnimationFrame(watchRest);
    };

    const place = (fresh: boolean) => {
      const box = shell.current;
      const menu = list.current;
      const button = trigger.current;
      if (!box || !menu || !button) return;
      const { collisionPadding: pad, customWidth } = latest.current;
      from = edgesOf(button);
      const below = innerHeight - from.top - pad;
      const above = from.bottom - pad;
      if (!customWidth) menu.style.width = `${from.right - from.left}px`;
      menu.style.setProperty("--select-room", `${Math.max(below, above, 0)}px`);
      up = menu.offsetHeight > below && above > below;
      menu.style.setProperty(
        "--select-room",
        `${Math.max(0, up ? above : below)}px`,
      );
      const width = menu.offsetWidth;
      const height = menu.offsetHeight;
      const alignEnd =
        from.left + width > innerWidth - pad ||
        (from.left + from.right) / 2 > innerWidth / 2;
      const x = clamp(
        alignEnd ? from.right - width : from.left,
        pad,
        Math.max(pad, innerWidth - pad - width),
      );
      const yTop = up ? from.bottom - height : from.top;
      to = { bottom: yTop + height, left: x, right: x + width, top: yTop };
      menu.style.top = up ? "auto" : "0";
      menu.style.bottom = up ? "0" : "auto";
      menu.style.left = alignEnd ? "auto" : "0";
      menu.style.right = alignEnd ? "0" : "auto";
      const face = ghost.current;
      if (face) {
        face.style.width = `${from.right - from.left}px`;
        face.style.height = `${from.bottom - from.top}px`;
        face.style.top = up ? "auto" : "0";
        face.style.bottom = up ? "0" : "auto";
        face.style.left = alignEnd ? "auto" : `${from.left - x}px`;
        face.style.right = alignEnd ? `${x + width - from.right}px` : "auto";
      }
      const ox = clamp((from.left + from.right) / 2 - x, 0, width);
      origin = `${ox.toFixed(1)}px ${up ? "100%" : "0%"}`;

      items = Array.from(menu.querySelectorAll<HTMLElement>('[role="option"]'));
      looks = [];
      rows = items.map((item) => ({
        disabled: item.getAttribute("aria-disabled") === "true",
        height: item.offsetHeight,
        top: item.offsetTop,
      }));
      menu.style.touchAction =
        menu.scrollHeight > menu.clientHeight ? "pan-y" : "none";
      const first = items[0];
      if (first) {
        rowX = first.offsetLeft;
        rowW = first.offsetWidth;
        const outer = parseFloat(getComputedStyle(box).borderTopLeftRadius);
        const inset = Math.min(first.offsetLeft, first.offsetTop);
        const radius = `${Math.max(0, outer - inset)}px`;
        if (fill.current) fill.current.style.borderRadius = radius;
        if (lens.current) lens.current.style.borderRadius = radius;
      }

      if (fresh) {
        const chosen = rows[target];
        if (chosen) {
          menu.scrollTop = chosen.top - (menu.clientHeight - chosen.height) / 2;
        }
        top.x = from.top;
        bottom.x = from.bottom;
        left.x = from.left;
        right.x = from.right;
        top.v = bottom.v = left.v = right.v = 0;
        reveal.x = reveal.v = 0;
        amount.x = amount.v = stretch.x = stretch.v = 0;
        y.x = chosen?.top ?? 0;
        h.x = chosen?.height ?? 0;
        y.v = h.v = 0;
      }
      const scrolled = menu.scrollTop;
      firstShown = Math.max(
        0,
        rows.findIndex((row) => row.top + row.height > scrolled),
      );
      draw();
      wake();
    };

    const open = () => {
      if (state === "open") return;
      const reopening = state === "closing";
      state = "open";
      const chosen = latest.current.selectedIndex;
      aim(
        chosen >= 0 && !latest.current.options[chosen]?.disabled
          ? chosen
          : NONE,
      );
      setExpanded(true);
      if (reopening) place(false);
      else setMounted(true);
    };

    const close = () => {
      if (state !== "open") return;
      state = "closing";
      pressed = dragging = false;
      pointer = null;
      setExpanded(false);
      const button = trigger.current;
      if (button) from = edgesOf(button);
      if (reduced.matches) {
        settle();
        return;
      }
      wake();
      requestAnimationFrame(watchRest);
    };

    const choose = (index: number) => {
      const { onChange: report, options: all } = latest.current;
      const option = all[index];
      if (!option || option.disabled) return;
      setInner(option.value);
      report?.(option.value, option);
      close();
    };

    const release = (event: globalThis.PointerEvent, cancel: boolean) => {
      if (event.pointerId !== pointer) return;
      pointer = null;
      const over = inside(event.clientX, event.clientY);
      const picked = cancel
        ? NONE
        : dragging
          ? over
            ? rowAt(rows, y.x + h.x / 2)
            : NONE
          : fromTrigger
            ? NONE
            : tapped;
      pressed = dragging = false;
      if (picked !== NONE) {
        aim(picked);
        choose(picked);
        return;
      }
      wake();
    };

    const onMove = (event: globalThis.PointerEvent) => {
      if (event.pointerId !== pointer) return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (
        canDrag &&
        !dragging &&
        Math.hypot(pointerX - startX, pointerY - startY) > DRAG_SLOP &&
        (!fromTrigger || inside(pointerX, pointerY))
      ) {
        dragging = true;
        pressed = true;
        if (target === NONE) aim(rowAt(rows, localY(pointerY)));
      }
      if (dragging) wake();
    };
    const onUp = (event: globalThis.PointerEvent) => release(event, false);
    const onCancel = (event: globalThis.PointerEvent) => release(event, true);
    const onOutside = (event: globalThis.PointerEvent) => {
      if (state !== "open") return;
      const node = event.target as Node;
      if (trigger.current?.contains(node) || shell.current?.contains(node)) {
        return;
      }
      close();
    };
    const onResize = () => close();

    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onCancel);
    addEventListener("pointerdown", onOutside, true);
    addEventListener("resize", onResize);

    const press = (
      event: PointerEvent<HTMLElement>,
      origin: "trigger" | "menu",
    ) => {
      pointer = event.pointerId;
      fromTrigger = origin === "trigger";
      startX = pointerX = event.clientX;
      startY = pointerY = event.clientY;
      dragging = false;
      canDrag = true;
    };

    const scrollTo = (index: number) => {
      const menu = list.current;
      const row = rows[index];
      if (!menu || !row) return;
      if (row.top < menu.scrollTop) menu.scrollTop = row.top;
      else if (row.top + row.height > menu.scrollTop + menu.clientHeight) {
        menu.scrollTop = row.top + row.height - menu.clientHeight;
      }
    };

    engine.current = {
      close,
      key(event) {
        const step =
          event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
        if (step) {
          event.preventDefault();
          if (state !== "open") {
            open();
            return;
          }
          for (
            let index = target + step;
            index >= 0 && index < rows.length;
            index += step
          ) {
            if (rows[index]!.disabled) continue;
            aim(index);
            scrollTo(index);
            wake();
            return;
          }
          return;
        }
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          if (state !== "open") open();
          else if (target !== NONE) choose(target);
          else close();
        }
      },
      listDown(event) {
        event.nativeEvent.stopImmediatePropagation();
        if (event.button !== 0 || state !== "open") return;
        const item = (event.target as Element).closest('[role="option"]');
        const items = list.current?.querySelectorAll('[role="option"]');
        tapped = item && items ? Array.from(items).indexOf(item) : NONE;
        if (tapped !== NONE && rows[tapped]?.disabled) tapped = NONE;
        press(event, "menu");
        if (tapped === NONE) return;
        const menu = list.current;
        const scrolls = menu ? menu.scrollHeight > menu.clientHeight : false;
        if (event.pointerType === "touch" && scrolls) {
          canDrag = false;
          aim(tapped);
          wake();
          return;
        }
        aim(tapped);
        pressed = true;
        wake();
      },
      listHover(event) {
        if (event.pointerType !== "mouse" || pointer !== null) return;
        const item = (event.target as Element).closest('[role="option"]');
        const items = list.current?.querySelectorAll('[role="option"]');
        if (!item || !items) return;
        const index = Array.from(items).indexOf(item);
        if (index === target || rows[index]?.disabled) return;
        aim(index);
        wake();
      },
      mounted: () => place(true),
      open,
      triggerDown(event) {
        if (event.button !== 0) return;
        if (event.pointerType === "touch") return;
        if (state === "open") {
          close();
          return;
        }
        press(event, "trigger");
        open();
      },
    };

    return () => {
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onCancel);
      removeEventListener("pointerdown", onOutside, true);
      removeEventListener("resize", onResize);
      motion.stop();
      engine.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    if (mounted) engine.current?.mounted();
  }, [mounted]);

  useScrollLock(mounted);
  useEscapeKey(() => engine.current?.close(), expanded);

  const face = (
    <>
      <span className={SELECT.value({ className: classNames.value })}>
        {selectedOption?.icon ? (
          <Icon
            className={SELECT.icon({ className: classNames.icon })}
            icon={selectedOption.icon}
          />
        ) : null}
        {selectedOption ? (
          <span className={SELECT.label({ className: classNames.label })}>
            {selectedOption.label}
          </span>
        ) : (
          <span
            className={SELECT.placeholder({
              className: classNames.placeholder,
            })}
          >
            {placeholder ?? PLACEHOLDER}
          </span>
        )}
      </span>
      <Icon
        className={SELECT.chevron({ className: classNames.chevron })}
        icon={CHEVRON}
      />
    </>
  );
  const triggerClass = SELECT.trigger({
    shape,
    size,
    className: classNames.trigger,
  });

  const menu: ReactNode = mounted ? (
    <div
      className={SELECT.menu({ shape, size, className: classNames.menu })}
      data-cinematic=""
      onPointerDown={(event) => engine.current?.listDown(event)}
      ref={shell}
      style={{ visibility: "hidden" }}
    >
      <div
        aria-hidden="true"
        className={cn(
          triggerClass.replace(/\bliquid-touch\b/g, ""),
          "pointer-events-none absolute bg-transparent shadow-none ring-0",
        )}
        ref={ghost}
      >
        {face}
      </div>
      <div
        className={cn(
          "absolute max-h-menu overflow-y-auto overscroll-contain",
          size === "xs" || size === "sm" ? "p-1" : "p-1.5",
          classNames.content,
        )}
        id={listboxId}
        onPointerMove={(event) => engine.current?.listHover(event)}
        ref={list}
        role="listbox"
      >
        {options.length === 0 ? (
          <div className={SELECT.empty({ className: classNames.empty })}>
            {empty ?? EMPTY}
          </div>
        ) : (
          <>
            <span
              aria-hidden="true"
              className={SELECT.highlight({
                className: classNames.highlight,
              })}
              ref={fill}
              style={{ visibility: "hidden" }}
            />
            {options.map((option, index) => {
              const chosen = option.value === selected;
              return (
                <div
                  aria-disabled={option.disabled || undefined}
                  aria-selected={chosen}
                  className={SELECT.option({
                    shape,
                    size,
                    className: classNames.option,
                  })}
                  data-highlighted={index === lit || undefined}
                  key={option.value}
                  role="option"
                >
                  {chosen ? (
                    <Icon
                      className={SELECT.check({
                        className: classNames.check,
                      })}
                      icon={SELECTED}
                    />
                  ) : null}
                  <span
                    className={SELECT.optionBody({
                      className: classNames.optionBody,
                    })}
                  >
                    {option.icon ? (
                      <Icon
                        className={SELECT.icon({
                          className: classNames.icon,
                        })}
                        icon={option.icon}
                      />
                    ) : null}
                    <span
                      className={SELECT.text({
                        className: classNames.text,
                      })}
                    >
                      <span
                        className={SELECT.label({
                          className: classNames.label,
                        })}
                      >
                        {option.label}
                      </span>
                      {option.description ? (
                        <span
                          className={SELECT.description({
                            className: classNames.description,
                          })}
                        >
                          {option.description}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </div>
              );
            })}
            <span
              aria-hidden="true"
              className="glass-lens pointer-events-none absolute top-0 left-0 z-10 [--glass-bezel:8] [--glass-tint:color-mix(in_oklab,var(--color-accent)_calc(var(--ambient-presence,0)*17%+3%),transparent)] [--glass-rim:2.2]"
              ref={lens}
              style={{ opacity: 0, visibility: "hidden" }}
            />
          </>
        )}
      </div>
    </div>
  ) : null;

  return (
    <div className={SELECT.root({ className: [classNames.root, className] })}>
      {name ? <input name={name} type="hidden" value={selected ?? ""} /> : null}
      <button
        aria-controls={listboxId}
        aria-expanded={expanded}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        className={triggerClass}
        disabled={disabled}
        onClick={(event) => {
          if (event.detail !== 0 && !touched.current) return;
          if (expanded) engine.current?.close();
          else engine.current?.open();
        }}
        onKeyDown={(event) => engine.current?.key(event)}
        onPointerDown={(event) => {
          touched.current = event.pointerType === "touch";
          engine.current?.triggerDown(event);
        }}
        ref={trigger}
        role="combobox"
        type="button"
      >
        {face}
      </button>
      {menu && typeof document !== "undefined"
        ? createPortal(menu, document.body)
        : null}
    </div>
  );
}
