"use client";

import {
  type HTMLAttributes,
  isValidElement,
  type ReactElement,
  type ReactNode,
  type Ref,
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
  groupClosed,
  groupOpened,
  type LiveHandlers,
  type OpenKind,
  TooltipGroupContext,
} from "./group";
import { placeTooltip, type TooltipAlign, type TooltipSide } from "./placement";
import { TOOLTIP_PARTS } from "./props";
import { Slot, type TriggerProps } from "./slot";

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

export { FloatTipProvider } from "./group";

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
