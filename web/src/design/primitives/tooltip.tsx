"use client";

import { clamp } from "@/motion/core/math";
import {
  cloneElement,
  createContext,
  type FocusEvent,
  type HTMLAttributes,
  isValidElement,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  tipProps,
  type TipSide as Side,
  TOOLTIP,
  TOOLTIP_PARTS,
} from "@/design/primitives/tip";
import { extractPaletteFromImage } from "@omerdlw/base-framework/ambient";
import { DOCK_TOOLTIP } from "@/design/dock/theme";
import { withTimeout } from "@/lib/http";

type TooltipSide = "top" | "right" | "bottom" | "left";
type TooltipAlign = "start" | "center" | "end";

interface PlacementBox {
  height: number;
  left: number;
  top: number;
  width: number;
}

interface PlacementInput {
  align: TooltipAlign;
  collisionPadding: number;
  content: { height: number; width: number };
  pixelRatio?: number;
  side: TooltipSide;
  sideOffset: number;
  trigger: PlacementBox;
  viewport: { height: number; width: number };
}

interface Placement {
  availableHeight: number;
  availableWidth: number;
  originX: number;
  originY: number;
  side: TooltipSide;
  x: number;
  y: number;
}

const OPPOSITE: Readonly<Record<TooltipSide, TooltipSide>> = {
  bottom: "top",
  left: "right",
  right: "left",
  top: "bottom",
};

const isVertical = (side: TooltipSide) => side === "top" || side === "bottom";

function roomOn(
  side: TooltipSide,
  { trigger, viewport, sideOffset, collisionPadding }: PlacementInput,
): number {
  const gap = sideOffset + collisionPadding;
  switch (side) {
    case "top":
      return trigger.top - gap;
    case "bottom":
      return viewport.height - (trigger.top + trigger.height) - gap;
    case "left":
      return trigger.left - gap;
    case "right":
      return viewport.width - (trigger.left + trigger.width) - gap;
  }
}

const snap = (value: number, ratio: number) =>
  Math.round(value * ratio) / ratio;

function resolveSide(input: PlacementInput): TooltipSide {
  const preferred = input.side;
  const needed = isVertical(preferred)
    ? input.content.height
    : input.content.width;
  const room = roomOn(preferred, input);
  if (room >= needed) return preferred;
  const opposite = OPPOSITE[preferred];
  return roomOn(opposite, input) > room ? opposite : preferred;
}

export function placeTooltip(input: PlacementInput): Placement {
  const { align, collisionPadding, content, sideOffset, trigger, viewport } =
    input;
  const side = resolveSide(input);
  const vertical = isVertical(side);

  const crossStart = vertical ? trigger.left : trigger.top;
  const crossSize = vertical ? trigger.width : trigger.height;
  const ownSize = vertical ? content.width : content.height;
  const viewSize = vertical ? viewport.width : viewport.height;

  let cross =
    align === "start"
      ? crossStart
      : align === "end"
        ? crossStart + crossSize - ownSize
        : crossStart + (crossSize - ownSize) / 2;
  const min = collisionPadding;
  const max = viewSize - collisionPadding - ownSize;
  cross = max < min ? min : clamp(cross, min, max);
  cross = clamp(cross, crossStart - ownSize, crossStart + crossSize);

  let main: number;
  if (side === "top") main = trigger.top - sideOffset - content.height;
  else if (side === "bottom") main = trigger.top + trigger.height + sideOffset;
  else if (side === "left") main = trigger.left - sideOffset - content.width;
  else main = trigger.left + trigger.width + sideOffset;

  const ratio = input.pixelRatio && input.pixelRatio > 0 ? input.pixelRatio : 1;
  const x = snap(vertical ? cross : main, ratio);
  const y = snap(vertical ? main : cross, ratio);

  const anchor = clamp(crossStart + crossSize / 2 - cross, 0, ownSize);
  const facing =
    side === "top" ? content.height : side === "left" ? content.width : 0;

  const room = Math.max(0, roomOn(side, input));
  const across = Math.max(0, viewSize - collisionPadding * 2);

  return {
    availableHeight: vertical ? room : across,
    availableWidth: vertical ? across : room,
    originX: vertical ? anchor : facing,
    originY: vertical ? facing : anchor,
    side,
    x,
    y,
  };
}

interface TriggerProps {
  "aria-describedby"?: string;
  "data-state"?: string;
  onBlur?: (event: FocusEvent<HTMLElement>) => void;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  onFocus?: (event: FocusEvent<HTMLElement>) => void;
  onPointerDown?: (event: PointerEvent<HTMLElement>) => void;
  onPointerLeave?: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove?: (event: PointerEvent<HTMLElement>) => void;
  ref?: Ref<HTMLElement>;
}

type TriggerHandler = Exclude<
  keyof TriggerProps,
  "aria-describedby" | "data-state" | "ref"
>;

const TRIGGER_HANDLERS: readonly TriggerHandler[] = [
  "onBlur",
  "onClick",
  "onFocus",
  "onPointerDown",
  "onPointerLeave",
  "onPointerMove",
];

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

type EventHandler = (event: { defaultPrevented: boolean }) => void;

interface SlotProps extends TriggerProps {
  children: ReactElement<TriggerProps>;
  forwardRef?: Ref<HTMLElement>;
}

export function Slot({ children, forwardRef, ref, ...ours }: SlotProps) {
  const theirs = children.props;
  const merged: TriggerProps = {
    "aria-describedby": ours["aria-describedby"] ?? theirs["aria-describedby"],
    "data-state": ours["data-state"],
    ref: (node: HTMLElement | null) => {
      assignRef(ref, node);
      assignRef(theirs.ref, node);
      assignRef(forwardRef, node);
    },
  };
  for (const name of TRIGGER_HANDLERS) {
    const own = theirs[name] as EventHandler | undefined;
    const added = ours[name] as EventHandler | undefined;
    if (!added) continue;
    (merged as Record<string, EventHandler>)[name] = (event) => {
      own?.(event);
      if (!event.defaultPrevented) added(event);
    };
  }
  return cloneElement(children, merged);
}

interface FloatTipProviderProps {
  children?: ReactNode;
  delayDuration?: number;
  skipDelayDuration?: number;
}

const DEFAULT_DELAY_MS = 700;
const DEFAULT_SKIP_DELAY_MS = 300;

type OpenKind = "delayed-open" | "instant-open";

interface LiveHandlers {
  close: () => void;
  open: (kind: OpenKind) => void;
}

interface TooltipGroup {
  active: RefObject<LiveHandlers> | null;
  instant: boolean;
  skipTimer: ReturnType<typeof setTimeout> | null;
}

interface TooltipGroupValue {
  delayDuration: number;
  group: TooltipGroup;
  skipDelayDuration: number;
}

const createGroup = (): TooltipGroup => ({
  active: null,
  instant: false,
  skipTimer: null,
});

const TooltipGroupContext = createContext<TooltipGroupValue>({
  delayDuration: DEFAULT_DELAY_MS,
  group: createGroup(),
  skipDelayDuration: DEFAULT_SKIP_DELAY_MS,
});

function clearSkipTimer(group: TooltipGroup): void {
  if (group.skipTimer === null) return;
  clearTimeout(group.skipTimer);
  group.skipTimer = null;
}

function groupOpened(
  group: TooltipGroup,
  live: RefObject<LiveHandlers>,
) {
  const previous = group.active;
  group.active = live;
  if (previous && previous !== live) previous.current.close();
  clearSkipTimer(group);
  group.instant = true;
}

function groupClosed(
  group: TooltipGroup,
  live: RefObject<LiveHandlers>,
  skipDelayMs: number,
) {
  if (group.active !== live) return;
  group.active = null;
  clearSkipTimer(group);
  group.skipTimer = setTimeout(
    () => {
      group.skipTimer = null;
      group.instant = false;
    },
    Math.max(0, skipDelayMs),
  );
}

export function FloatTipProvider({
  children,
  delayDuration = DEFAULT_DELAY_MS,
  skipDelayDuration = DEFAULT_SKIP_DELAY_MS,
}: FloatTipProviderProps) {
  const [group] = useState(createGroup);
  useEffect(() => () => clearSkipTimer(group), [group]);
  const value = { delayDuration, group, skipDelayDuration };
  return <TooltipGroupContext value={value}>{children}</TooltipGroupContext>;
}

interface FloatTipProps {
  align?: TooltipAlign;
  children: ReactNode;
  className?: string;
  classNames?: { content?: string; label?: string };
  collisionPadding?: number;
  contentProps?: Omit<
    HTMLAttributes<HTMLDivElement>,
    "children" | "className" | "id" | "role"
  > &
    Record<`data-${string}`, string | undefined>;
  defaultOpen?: boolean;
  delayMs?: number;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
  position?: TooltipSide;
  sideOffset?: number;
  text?: ReactNode;
  triggerRef?: Ref<HTMLButtonElement>;
}

const subscribeNothing = () => () => {};
const onClient = () => true;
const onServer = () => false;
const useIsClient = () =>
  useSyncExternalStore(subscribeNothing, onClient, onServer);

const EXIT_FALLBACK_SLACK_MS = 50;

const noop = () => {};

const WRAPPER_STYLE = {
  left: 0,
  minWidth: "max-content",
  position: "fixed",
  top: 0,
  transform: "translate3d(0, -200%, 0)",
  willChange: "transform",
} as const;

function hasContent(text: ReactNode): boolean {
  return text !== undefined && text !== null && text !== false && text !== "";
}

function animationSpanMs(style: CSSStyleDeclaration): number {
  const toMs = (value: string) => {
    const amount = parseFloat(value);
    if (!Number.isFinite(amount)) return 0;
    return value.trim().endsWith("ms") ? amount : amount * 1000;
  };
  const durations = style.animationDuration.split(",").map(toMs);
  const delays = style.animationDelay.split(",").map(toMs);
  return durations.reduce(
    (longest, duration, index) =>
      Math.max(longest, duration + (delays[index] ?? delays[0] ?? 0)),
    0,
  );
}

export function FloatTip({
  align = "center",
  children,
  className,
  classNames,
  collisionPadding = 0,
  contentProps,
  defaultOpen,
  delayMs,
  onOpenChange,
  open,
  position = "top",
  sideOffset = 0,
  text,
  triggerRef,
}: FloatTipProps) {
  const { delayDuration, group, skipDelayDuration } = use(TooltipGroupContext);
  const contentId = useId();
  const isClient = useIsClient();

  const [uncontrolledOpen, setUncontrolledOpen] = useState(
    defaultOpen ?? false,
  );
  const [openKind, setOpenKind] = useState<OpenKind>("delayed-open");
  const isControlled = open !== undefined;
  const requestedOpen = isControlled ? open : uncontrolledOpen;
  const isOpen = requestedOpen && hasContent(text);

  const [wasOpen, setWasOpen] = useState(isOpen);
  const [exiting, setExiting] = useState(false);
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    setExiting(!isOpen);
  }
  const present = isOpen || exiting;

  const triggerNodeRef = useRef<HTMLElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerOpenedRef = useRef(false);
  const pointerDownRef = useRef(false);
  const openAnimationRef = useRef("none");
  const liveRef = useRef<LiveHandlers>({ close: noop, open: noop });

  const clearOpenTimer = () => {
    if (openTimerRef.current === null) return;
    clearTimeout(openTimerRef.current);
    openTimerRef.current = null;
  };

  const change = (next: boolean, kind?: OpenKind) => {
    if (kind) setOpenKind(kind);
    if (next === requestedOpen) return;
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  const close = () => {
    clearOpenTimer();
    change(false);
  };

  useLayoutEffect(() => {
    liveRef.current = {
      close,
      open: (kind) => {
        clearOpenTimer();
        change(true, kind);
      },
    };
  });

  const openNow = () => {
    clearOpenTimer();
    change(true, "instant-open");
  };

  const openAfterDelay = () => {
    if (group.instant) {
      openNow();
      return;
    }
    clearOpenTimer();
    openTimerRef.current = setTimeout(() => {
      openTimerRef.current = null;
      liveRef.current.open("delayed-open");
    }, delayMs ?? delayDuration);
  };

  useEffect(() => {
    const timer = openTimerRef;
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const live = liveRef;
    groupOpened(group, live);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") live.current.close();
    };
    const onScroll = (event: Event) => {
      const target = event.target;
      const trigger = triggerNodeRef.current;
      if (target instanceof Node && trigger && target.contains(trigger)) {
        live.current.close();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll, { capture: true });
      groupClosed(group, live, skipDelayDuration);
    };
  }, [group, isOpen, skipDelayDuration]);

  useLayoutEffect(() => {
    if (!present) return;
    const wrapper = wrapperRef.current;
    const content = contentRef.current;
    const trigger = triggerNodeRef.current;
    if (!wrapper || !content || !trigger) return;

    const computed = getComputedStyle(content);
    if (computed.zIndex && computed.zIndex !== "auto") {
      wrapper.style.zIndex = computed.zIndex;
    }
    openAnimationRef.current = computed.animationName || "none";

    let frame = 0;
    const place = () => {
      frame = 0;
      const box = trigger.getBoundingClientRect();
      const root = document.documentElement;
      const placement = placeTooltip({
        align,
        collisionPadding,
        content: { height: content.offsetHeight, width: content.offsetWidth },
        pixelRatio: window.devicePixelRatio,
        side: position,
        sideOffset,
        trigger: box,
        viewport: { height: root.clientHeight, width: root.clientWidth },
      });
      wrapper.style.transform = `translate3d(${placement.x}px, ${placement.y}px, 0)`;
      content.dataset.side = placement.side;
      const vars = {
        "--tooltip-available-height": `${placement.availableHeight}px`,
        "--tooltip-available-width": `${placement.availableWidth}px`,
        "--tooltip-transform-origin": `${placement.originX}px ${placement.originY}px`,
        "--tooltip-trigger-height": `${box.height}px`,
        "--tooltip-trigger-width": `${box.width}px`,
      };
      for (const [name, value] of Object.entries(vars)) {
        content.style.setProperty(name, value);
      }
    };
    place();

    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(place);
    };
    window.addEventListener("resize", schedule, { passive: true });
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(schedule);
    observer?.observe(trigger);
    observer?.observe(content);
    return () => {
      if (frame !== 0) cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
    };
  }, [align, collisionPadding, position, present, sideOffset]);

  useLayoutEffect(() => {
    if (!exiting) return;
    const content = contentRef.current;
    const finish = () => setExiting(false);
    const computed = content ? getComputedStyle(content) : null;
    const animation = computed?.animationName || "none";
    if (
      !content ||
      !computed ||
      computed.display === "none" ||
      animation === "none" ||
      animation === openAnimationRef.current
    ) {
      finish();
      return;
    }
    const onEnd = (event: AnimationEvent) => {
      if (event.target === content) finish();
    };
    content.addEventListener("animationend", onEnd);
    content.addEventListener("animationcancel", onEnd);
    const fallback = setTimeout(
      finish,
      animationSpanMs(computed) + EXIT_FALLBACK_SLACK_MS,
    );
    return () => {
      content.removeEventListener("animationend", onEnd);
      content.removeEventListener("animationcancel", onEnd);
      clearTimeout(fallback);
    };
  }, [exiting]);

  const child: ReactElement<TriggerProps> = isValidElement<TriggerProps>(
    children,
  ) ? (
    children
  ) : (
    <span>{children}</span>
  );
  const state = isOpen ? openKind : "closed";

  const trigger = (
    <Slot
      aria-describedby={isOpen ? contentId : undefined}
      data-state={state}
      forwardRef={triggerRef}
      onBlur={close}
      onClick={close}
      onFocus={() => {
        if (!pointerDownRef.current) openNow();
      }}
      onPointerDown={() => {
        pointerDownRef.current = true;
        document.addEventListener(
          "pointerup",
          () => {
            pointerDownRef.current = false;
          },
          { once: true },
        );
      }}
      onPointerLeave={() => {
        pointerOpenedRef.current = false;
        close();
      }}
      onPointerMove={(event) => {
        if (event.pointerType === "touch" || pointerOpenedRef.current) return;
        pointerOpenedRef.current = true;
        openAfterDelay();
      }}
      ref={triggerNodeRef}
    >
      {child}
    </Slot>
  );

  return (
    <>
      {trigger}
      {present && isClient
        ? createPortal(
            <div data-tooltip-wrapper="" ref={wrapperRef} style={WRAPPER_STYLE}>
              <div
                data-align={align}
                {...contentProps}
                className={TOOLTIP_PARTS.content({
                  className: [classNames?.content, className],
                })}
                data-state={state}
                id={contentId}
                ref={contentRef}
                role="tooltip"
                style={{ pointerEvents: "none", ...contentProps?.style }}
              >
                <span
                  className={TOOLTIP_PARTS.label({
                    className: classNames?.label,
                  })}
                >
                  {text}
                </span>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

interface TooltipProps {
  children: ReactNode;
  "data-cursor-owned"?: string;
  position?: Side;
  text: string;
  triggerClassName?: string;
}

export function Tooltip({
  children,
  position = "top",
  text,
  triggerClassName,
  ...props
}: TooltipProps) {
  const tip = tipProps(text, {
    owned: "data-cursor-owned" in props,
    side: position,
  });
  if (triggerClassName === undefined && isValidElement(children)) {
    return cloneElement(children as React.ReactElement<object>, tip);
  }
  return (
    <span className={triggerClassName} {...tip}>
      {children}
    </span>
  );
}

const TRIGGER = "[data-tip], [data-tip-account], .dock-command[aria-label]";
const OFF = ":disabled, [aria-disabled='true']";
const FINE_POINTER = "(hover: hover) and (pointer: fine)";

const DELAY = 300;
const SKIP = 150;
const ACCOUNT_DELAY = 140;
const PATIENCE = 300;
const MORPH = 340;
const GAP = 10;
const DOCK_GAP = 6;
const PAD = 8;
const SLATE = /^(.*\S)\s+\((\d{4})\)(?:,\s*(.+))?$/;

const BASE = "pointer-events-none w-max";

interface Face {
  avatarUrl: string | null;
  backgroundUrl: string | null;
  bio: string | null;
  displayName: string;
  followers: number;
  following: number;
  isPrivate: boolean;
  username: string;
}

interface Spec {
  account?: Face;
  light?: { page: string; presence: number };
  image?: string;
  sub?: string;
  text: string;
}

const faces = new Map<string, Promise<Face | null>>();

function faceOf(username: string): Promise<Face | null> {
  let face = faces.get(username);
  if (!face) {
    face = fetch(`/api/account/card?username=${encodeURIComponent(username)}`, {
      signal: withTimeout(),
    })
      .then((response) =>
        response.ok ? (response.json() as Promise<Face>) : null,
      )
      .catch(() => null);
    faces.set(username, face);
    void face.then((found) => {
      if (!found) faces.delete(username);
    });
  }
  return face;
}

const compactCount = (value: number) =>
  new Intl.NumberFormat("en", { notation: "compact" }).format(value);

function part(tag: string, className: string, text?: string): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  if (text) element.textContent = text;
  return element;
}

export function TipHost(): null {
  useEffect(() => {
    const fine = matchMedia(FINE_POINTER);
    let tip: HTMLElement | null = null;
    let open = false;
    let timer = 0;
    let morphTimer = 0;
    let closedAt = -Infinity;
    let current: HTMLElement | null = null;

    const element = () => {
      if (tip?.isConnected) return tip;
      tip = document.createElement("div");
      tip.setAttribute("aria-hidden", "true");
      tip.dataset.part = "tip";
      tip.dataset.glassLive = "";
      tip.dataset.shown = "false";
      Object.assign(tip.style, { left: "0", position: "fixed", top: "0" });
      document.body.append(tip);
      return tip;
    };

    const line = (spec: Spec) => {
      const span = document.createElement("span");
      const face = spec.account;
      if (face) {
        span.dataset.layout = "account";
        const name = face.displayName || face.username;
        const slot = (tag: string, kind: string, text?: string) => {
          const element = part(tag, "", text);
          element.dataset.slot = kind;
          return element;
        };
        const banner = face.backgroundUrl
          ? Object.assign(document.createElement("img"), {
              alt: "",
              src: face.backgroundUrl,
            })
          : document.createElement("span");
        banner.dataset.slot = "banner";
        const avatar = face.avatarUrl
          ? Object.assign(document.createElement("img"), {
              alt: "",
              src: face.avatarUrl,
            })
          : part("span", "", name.slice(0, 1));
        avatar.dataset.slot = "avatar";
        const stat = (value: number, label: string) => {
          const cell = document.createElement("span");
          cell.append(
            part("span", "", compactCount(value)),
            part("span", "", label),
          );
          return cell;
        };
        const stats = slot("span", "stats");
        stats.append(
          stat(face.followers, "Followers"),
          stat(face.following, "Following"),
        );
        span.append(
          banner,
          avatar,
          slot("span", "name", name),
          slot(
            "span",
            "handle",
            `@${face.username}${face.isPrivate ? " \u00b7 Private" : ""}`,
          ),
        );
        if (face.bio) span.append(slot("span", "bio", face.bio));
        span.append(stats);
        return span;
      }
      if (spec.image) {
        span.dataset.layout = "portrait";
        span.append(
          Object.assign(document.createElement("img"), {
            alt: spec.text,
            src: spec.image,
          }),
        );
        return span;
      }
      if (spec.sub) {
        const meta = part("span", TOOLTIP.meta, spec.sub);
        span.append(spec.text, meta);
        return span;
      }
      const slate = SLATE.exec(spec.text);
      if (!slate) {
        span.textContent = spec.text;
        return span;
      }
      const meta = document.createElement("span");
      meta.className = TOOLTIP.meta;
      meta.textContent = slate[3] ? `${slate[2]} \u00b7 ${slate[3]}` : slate[2];
      span.append(slate[1], meta);
      return span;
    };

    const fill = (node: HTMLElement, spec: Spec, morph: boolean) => {
      clearTimeout(morphTimer);
      node.querySelectorAll("[data-leaving]").forEach((gone) => gone.remove());
      const from = { height: node.offsetHeight, width: node.offsetWidth };
      const old = morph ? node.firstElementChild : null;
      const next = line(spec);
      const layout = next.dataset.layout;
      node.style.padding =
        layout === "portrait" || layout === "account" ? "6px" : "";
      node.replaceChildren(next);
      if (layout === "account") node.dataset.glass = "card";
      else delete node.dataset.glass;
      if (layout === "account") node.dataset.pageScope = "";
      else delete node.dataset.pageScope;
      if (spec.light) {
        node.style.setProperty("--ambient-page", spec.light.page);
        node.style.setProperty("--ambient-presence", `${spec.light.presence}`);
      } else {
        node.style.removeProperty("--ambient-page");
        node.style.removeProperty("--ambient-presence");
      }
      node.style.width = "";
      node.style.height = "";
      const to = { height: node.offsetHeight, width: node.offsetWidth };
      if (!old || (from.width === to.width && from.height === to.height)) {
        return to;
      }
      const style = getComputedStyle(node);
      const pad =
        parseFloat(style.paddingLeft) +
        parseFloat(style.paddingRight) +
        parseFloat(style.borderLeftWidth) +
        parseFloat(style.borderRightWidth);
      next.style.width = `${to.width - pad}px`;
      if (!layout) next.style.whiteSpace = "nowrap";
      next.dataset.entering = "";
      const leaving = old as HTMLElement;
      leaving.style.width = `${from.width - pad}px`;
      if (!leaving.dataset.layout) leaving.style.whiteSpace = "nowrap";
      leaving.dataset.leaving = "";
      node.append(leaving);
      node.style.width = `${from.width}px`;
      node.style.height = `${from.height}px`;
      void node.offsetWidth;
      node.style.width = `${to.width}px`;
      node.style.height = `${to.height}px`;
      const done = () => {
        leaving.remove();
        next.style.width = "";
        next.style.whiteSpace = "";
        next.removeAttribute("data-entering");
        node.style.width = "";
        node.style.height = "";
      };
      morphTimer = window.setTimeout(done, MORPH);
      return to;
    };

    const place = (control: HTMLElement, spec: Spec) => {
      const node = element();
      const dock =
        control.matches(".dock-command") || control.dataset.tipKind === "dock";
      const kind = dock ? DOCK_TOOLTIP : TOOLTIP.content;
      const same = node.dataset.kind === (dock ? "dock" : "card");
      node.className = `${kind} ${BASE}`;
      node.dataset.kind = dock ? "dock" : "card";
      const { height, width } = fill(node, spec, open && same);
      const box = control.getBoundingClientRect();
      const gap = dock ? DOCK_GAP : GAP;
      const root = document.documentElement;
      let side = control.dataset.tipSide ?? "top";
      const vertical = side === "top" || side === "bottom";
      const need = (vertical ? height : width) + gap + PAD;
      const room: Record<string, number> = {
        bottom: root.clientHeight - box.bottom,
        left: box.left,
        right: root.clientWidth - box.right,
        top: box.top,
      };
      const opposite = {
        bottom: "top",
        left: "right",
        right: "left",
        top: "bottom",
      }[side] as string;
      if (room[side] < need && room[opposite] > room[side]) side = opposite;
      const across = (start: number, size: number, own: number, view: number) =>
        Math.min(
          Math.max(start + (size - own) / 2, PAD),
          Math.max(view - own - PAD, PAD),
        );
      let x: number;
      let y: number;
      if (side === "top" || side === "bottom") {
        x = across(box.left, box.width, width, root.clientWidth);
        y = side === "top" ? box.top - height - gap : box.bottom + gap;
      } else {
        y = across(box.top, box.height, height, root.clientHeight);
        x = side === "left" ? box.left - width - gap : box.right + gap;
      }
      node.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
      node.dataset.side = side;
      node.style.setProperty("--tooltip-transform-origin", "50% 50%");
    };

    const show = (control: HTMLElement, spec: Spec) => {
      current = control;
      place(control, spec);
      const node = tip;
      if (!node || open) return;
      open = true;
      node.dataset.shown = "landing";
      requestAnimationFrame(() => {
        if (open) node.dataset.shown = "true";
      });
    };

    const hide = () => {
      clearTimeout(timer);
      current = null;
      if (!open) return;
      open = false;
      closedAt = performance.now();
      if (tip) tip.dataset.shown = "false";
    };

    const hidden = (control: HTMLElement) =>
      control.hasAttribute("data-cursor-owned") &&
      document.documentElement.classList.contains("reticle") &&
      !control.closest(".ui-motion");

    const specOf = (
      control: HTMLElement,
    ): Promise<Spec | null> | Spec | null => {
      const username = control.dataset.tipAccount;
      if (username) {
        return faceOf(username).then((account) => {
          if (!account) return null;
          const pictures = [account.backgroundUrl, account.avatarUrl].filter(
            (url): url is string => Boolean(url),
          );
          const loaded = Promise.all(
            pictures.map((url) => {
              const image = new Image();
              image.src = url;
              return image.decode().catch(() => undefined);
            }),
          );
          const light = pictures[0]
            ? extractPaletteFromImage(pictures[0])
                .then((palette) =>
                  palette
                    ? { page: palette.page, presence: palette.presence }
                    : undefined,
                )
                .catch(() => undefined)
            : undefined;
          const patience = new Promise<undefined>((done) =>
            setTimeout(done, PATIENCE),
          );
          return Promise.race([
            Promise.all([loaded, light]).then(([, found]) => found),
            patience,
          ]).then((found) => ({
            account,
            light: found ?? undefined,
            text: account.displayName,
          }));
        });
      }
      const text = control.dataset.tip ?? control.getAttribute("aria-label");
      if (!text) return null;
      const image = control.dataset.tipImage;
      if (image) new Image().src = image;
      return { image, sub: control.dataset.tipSub, text };
    };

    const onOver = (event: globalThis.PointerEvent) => {
      if (!fine.matches || event.pointerType === "touch") return;
      const control = (event.target as Element | null)?.closest<HTMLElement>(
        TRIGGER,
      );
      if (!control || control === current) return;
      const found = specOf(control);
      if (!found || control.matches(OFF) || hidden(control)) return hide();
      clearTimeout(timer);
      current = control;
      const run = () =>
        void Promise.resolve(found).then((spec) => {
          if (spec && current === control) show(control, spec);
        });
      if (open || performance.now() - closedAt < SKIP) run();
      else {
        timer = window.setTimeout(
          run,
          control.dataset.tipAccount ? ACCOUNT_DELAY : DELAY,
        );
      }
    };

    const onOut = (event: globalThis.PointerEvent) => {
      if (!current) return;
      const to = event.relatedTarget as Element | null;
      if (to && current.contains(to)) return;
      if (to?.closest?.(TRIGGER)) return;
      hide();
    };

    document.addEventListener("pointerover", onOver, true);
    document.addEventListener("pointerout", onOut, true);
    document.addEventListener("pointerdown", hide, true);
    window.addEventListener("scroll", hide, { capture: true, passive: true });
    return () => {
      clearTimeout(timer);
      clearTimeout(morphTimer);
      tip?.remove();
      document.removeEventListener("pointerover", onOver, true);
      document.removeEventListener("pointerout", onOut, true);
      document.removeEventListener("pointerdown", hide, true);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);

  return null;
}
