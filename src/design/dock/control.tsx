"use client";

import { type JSX, useEffect, useLayoutEffect, useRef } from "react";
import { FINE_POINTER } from "@/motion";
import {
  type DockActionDescriptor,
  useDockContextActions,
  useDockSelector,
} from "@omerdlw/base-framework/dock";

/*
 * A page keeps its clearance at the dock's resting height. What opens on the
 * dock (a search, a surface, the card stack) grows it far past what any
 * resting card needs, and the page must not move for that. Opening is read from
 * what is open, never guessed from the height: resting cards differ by more
 * than any threshold from one page to the next.
 */
let resting = 0;
let searching = false;

/** The search opens on the dock as a plain card, so it has to say so itself. */
export function markDockSearch(open: boolean): void {
  searching = open;
}

export function DockClear({
  edge = "padding",
  extra,
}: {
  edge?: "padding" | "bottom";
  extra: string;
}): JSX.Element {
  const ref = useRef<HTMLSpanElement>(null);
  const height = useDockSelector((state) => state.dockHeight);
  const opened = useDockSelector(
    (state) => state.isSurfaceOpen || state.expanded || state.isHudActive,
  );
  const openedRef = useRef(opened);

  // Closing must not apply the height of what is still closing, so only a new
  // height moves the page: `opened` is kept in a ref, not a dependency below.
  useLayoutEffect(() => {
    openedRef.current = opened;
  }, [opened]);

  useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent || height <= 0) return;
    const opening = searching || openedRef.current;
    if (!opening) resting = height;
    parent.style.setProperty(
      edge === "padding" ? "padding-bottom" : "bottom",
      `calc(${Math.round(opening && resting ? resting : height)}px + ${extra})`,
    );
  }, [edge, extra, height]);

  return <span hidden ref={ref} />;
}

export function useDockCommands(actions: Partial<DockActionDescriptor>[]) {
  const shown = actions.map((action) => ({
    ...action,
    visible: action.visible ?? true,
  }));
  useDockContextActions(shown);
}

const GROUP = ".dock-commands";
const TARGET = ".dock-command";
const OFF = ":disabled, [aria-disabled='true']";

const HOVER_CLASS = "pointer-events-none absolute left-0 top-0 rounded-full";

function useDockHover(): void {
  useEffect(() => {
    const fine = matchMedia(FINE_POINTER);
    let group: HTMLElement | null = null;
    let fill: HTMLElement | null = null;
    let shown = false;

    const attach = (next: HTMLElement) => {
      if (fill?.isConnected && group === next) return fill;
      fill?.remove();
      group = next;
      shown = false;
      fill = document.createElement("span");
      fill.className = HOVER_CLASS;
      fill.setAttribute("aria-hidden", "true");
      fill.dataset.part = "dock-hover";
      fill.dataset.shown = "false";
      next.prepend(fill);
      return fill;
    };

    const onOver = (event: PointerEvent) => {
      if (!fine.matches || event.pointerType === "touch") return;
      const control = (event.target as Element | null)?.closest<HTMLElement>(
        TARGET,
      );
      const next = control?.closest<HTMLElement>(GROUP);
      if (!control || !next || control.matches(OFF)) return;
      const element = attach(next);
      const frame = next.getBoundingClientRect();
      const box = control.getBoundingClientRect();
      element.style.width = `${box.width}px`;
      element.style.height = `${box.height}px`;
      element.style.translate = `${box.left - frame.left}px ${box.top - frame.top}px`;
      if (shown) return;
      shown = true;
      element.dataset.shown = "landing";
      requestAnimationFrame(() => {
        if (shown) element.dataset.shown = "true";
      });
    };

    const onOut = (event: PointerEvent) => {
      if (!fill || !group) return;
      const to = event.relatedTarget as Element | null;
      if (to?.closest?.(TARGET) && group.contains(to)) return;
      shown = false;
      fill.dataset.shown = "false";
    };

    document.addEventListener("pointerover", onOver, true);
    document.addEventListener("pointerout", onOut, true);
    return () => {
      document.removeEventListener("pointerover", onOver, true);
      document.removeEventListener("pointerout", onOut, true);
      fill?.remove();
    };
  }, []);
}

export function DockHover(): null {
  useDockHover();
  return null;
}
