"use client";

import {
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Select as Base } from "@base-ui/react/select";
import { useScrollLock } from "@omerdlw/base-framework/hooks";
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
      "data-highlighted:text-content data-selected:text-content data-disabled:cursor-not-allowed data-disabled:opacity-50",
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
  /** What type-to-find matches, when the label is not a plain string. */
  text?: string;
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
  aim: (index: number) => void;
  close: () => void;
  listDown: (event: PointerEvent<HTMLDivElement>) => void;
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
  const [inner, setInner] = useState(defaultValue);
  const selected = value !== undefined ? value : inner;
  const selectedIndex = options.findIndex(
    (option) => option.value === selected,
  );
  const selectedOption = options[selectedIndex] ?? null;

  // Base UI owns whether the list is open; it stays mounted until the shell
  // has sprung back into its trigger.
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const actions = useRef<Base.Root.Actions>(null);

  const trigger = useRef<HTMLButtonElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const engine = useRef<Controller | null>(null);

  const latest = useRef({
    collisionPadding,
    customWidth: Boolean(classNames.content),
    onChange,
    options,
    selectedIndex,
    value: selected,
  });
  useLayoutEffect(() => {
    latest.current = {
      collisionPadding,
      customWidth: Boolean(classNames.content),
      onChange,
      options,
      selectedIndex,
      value: selected,
    };
  });

  const change = useCallback((next: T) => {
    const { onChange: report, options: all } = latest.current;
    const option = all.find((item) => item.value === next);
    if (!option || option.disabled) return;
    setInner(option.value);
    report?.(option.value, option);
  }, []);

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
    let waiting = 0;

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
    };

    const settle = () => {
      if (state === "closing") {
        state = "closed";
        trigger.current?.style.removeProperty("opacity");
        actions.current?.unmount();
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

    const show = () => {
      if (state === "open") return;
      const reopening = state === "closing";
      state = "open";
      const chosen = latest.current.selectedIndex;
      target =
        chosen >= 0 && !latest.current.options[chosen]?.disabled
          ? chosen
          : NONE;
      setMounted(true);
      // Base UI renders the popup a frame after it opens.
      const seat = () => {
        if (state !== "open") return;
        if (list.current?.offsetHeight) place(!reopening);
        else waiting = requestAnimationFrame(seat);
      };
      seat();
    };

    const close = () => {
      if (state !== "open") return;
      state = "closing";
      cancelAnimationFrame(waiting);
      pressed = dragging = false;
      pointer = null;
      const button = trigger.current;
      if (button) from = edgesOf(button);
      if (reduced.matches) {
        queueMicrotask(settle);
        return;
      }
      wake();
      requestAnimationFrame(watchRest);
    };

    const choose = (index: number) => {
      const option = latest.current.options[index];
      if (!option || option.disabled) return;
      if (option.value !== latest.current.value) change(option.value);
      actions.current?.close();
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
        target = picked;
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
        if (target === NONE) target = rowAt(rows, localY(pointerY));
      }
      if (dragging) wake();
    };
    const onUp = (event: globalThis.PointerEvent) => release(event, false);
    const onCancel = (event: globalThis.PointerEvent) => release(event, true);
    const onResize = () => actions.current?.close();

    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onCancel);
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

    engine.current = {
      aim(index) {
        if (state !== "open" || dragging || rows[index]?.disabled) return;
        target = index;
        wake();
      },
      close,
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
        target = tapped;
        if (event.pointerType === "touch" && scrolls) canDrag = false;
        else pressed = true;
        wake();
      },
      open: show,
      triggerDown(event) {
        if (event.button !== 0 || event.pointerType === "touch") return;
        press(event, "trigger");
      },
    };

    return () => {
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onCancel);
      removeEventListener("resize", onResize);
      cancelAnimationFrame(waiting);
      motion.stop();
      engine.current = null;
    };
  }, [change]);

  useLayoutEffect(() => {
    if (open) engine.current?.open();
    else engine.current?.close();
  }, [open]);

  useScrollLock(mounted);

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

  return (
    <div className={SELECT.root({ className: [classNames.root, className] })}>
      <Base.Root
        actionsRef={actions}
        disabled={disabled}
        modal={false}
        name={name}
        onOpenChange={(next, details) => {
          if (!next) details.preventUnmountOnClose();
          setOpen(next);
        }}
        onValueChange={(next) => change(next as T)}
        open={open}
        value={selected ?? null}
      >
        <Base.Trigger
          aria-label={ariaLabel}
          className={triggerClass}
          onPointerDown={(event) => engine.current?.triggerDown(event)}
          ref={trigger}
        >
          {face}
        </Base.Trigger>
        <Base.Portal>
          <Base.Positioner
            alignItemWithTrigger={false}
            // The dock's focus trap lets focus into a modal dialog only.
            aria-label={ariaLabel ?? "Options"}
            aria-modal="true"
            role="dialog"
            // The shell places and moves itself.
            style={{ position: "static", transform: "none" }}
          >
            <Base.Popup
              className={SELECT.menu({
                shape,
                size,
                className: classNames.menu,
              })}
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
              <Base.List
                className={cn(
                  "absolute max-h-menu overflow-y-auto overscroll-contain",
                  size === "xs" || size === "sm" ? "p-1" : "p-1.5",
                  classNames.content,
                )}
                ref={list}
              >
                {options.length === 0 ? (
                  <div
                    className={SELECT.empty({ className: classNames.empty })}
                  >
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
                    {options.map((option, index) => (
                      <Base.Item
                        className={SELECT.option({
                          shape,
                          size,
                          className: classNames.option,
                        })}
                        disabled={option.disabled}
                        key={option.value}
                        label={
                          option.text ??
                          (typeof option.label === "string"
                            ? option.label
                            : undefined)
                        }
                        // A pointer's pick belongs to the lens, on release.
                        onClick={(event) => {
                          if (event.detail !== 0) event.preventBaseUIHandler();
                        }}
                        onFocus={() => engine.current?.aim(index)}
                        onMouseUp={(event) => event.preventBaseUIHandler()}
                        value={option.value}
                      >
                        {option.value === selected ? (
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
                      </Base.Item>
                    ))}
                    <span
                      aria-hidden="true"
                      className="glass-lens pointer-events-none absolute top-0 left-0 z-10 [--glass-bezel:8] [--glass-tint:color-mix(in_oklab,var(--color-accent)_calc(var(--ambient-presence,0)*17%+3%),transparent)] [--glass-rim:2.2]"
                      ref={lens}
                      style={{ opacity: 0, visibility: "hidden" }}
                    />
                  </>
                )}
              </Base.List>
            </Base.Popup>
          </Base.Positioner>
        </Base.Portal>
      </Base.Root>
    </div>
  );
}
