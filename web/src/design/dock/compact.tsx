"use client";

import { useEffect, useRef } from "react";
import { useDockActions, useDockSelector } from "@omerdlw/base-framework/dock";
import { useDockHover } from "@/design/dock/hover";
import { useEngine } from "@/motion/core/react";
import { createHold } from "@/shared/use-store";

const CARD_ZONE = 160;

const INTENT_DOWN = 24;
const INTENT_UP = 120;

const cardHold = createHold();

const rowHold = createHold();

export const useKeepDockCard = (active: boolean): void =>
  cardHold.useHold(active);

export const useHoldDockCompact = (active: boolean): void =>
  rowHold.useHold(active);

export function DockCompact(): null {
  const engine = useEngine();
  const { setCompact } = useDockActions();
  const compact = useDockSelector((state) => state.compact);
  const held = cardHold.useHeld();
  const shown = useRef({ anchor: 0, compact: false, held: false });
  useDockHover();

  useEffect(() => {
    if (shown.current.compact === compact) return;
    shown.current = { ...shown.current, anchor: engine.scroll.get(), compact };
  }, [compact, engine]);

  useEffect(() => {
    shown.current = {
      anchor: engine.scroll.get(),
      compact: held ? false : shown.current.compact,
      held,
    };
    if (held) setCompact(false);
  }, [engine, held, setCompact]);

  useEffect(() => {
    const show = (next: boolean, y: number) => {
      shown.current = { ...shown.current, anchor: y, compact: next };
      setCompact(next);
    };
    shown.current.anchor = engine.scroll.get();
    return engine.scroll.subscribe((y) => {
      const { anchor, compact: current, held: isHolding } = shown.current;
      if (isHolding) return;
      if (rowHold.held()) {
        shown.current.anchor = y;
        return;
      }
      if (y <= CARD_ZONE) {
        if (current) show(false, y);
        else shown.current.anchor = Math.min(anchor, y);
        return;
      }
      if (current) {
        if (y > anchor) shown.current.anchor = y;
        else if (anchor - y > INTENT_UP) show(false, y);
        return;
      }
      if (y < anchor) shown.current.anchor = y;
      else if (y - anchor > INTENT_DOWN) show(true, y);
    });
  }, [engine, setCompact]);

  return null;
}
