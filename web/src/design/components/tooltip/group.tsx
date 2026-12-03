"use client";

import {
  createContext,
  type ReactNode,
  type RefObject,
  useEffect,
  useState,
} from "react";

interface FloatTipProviderProps {
  children?: ReactNode;
  delayDuration?: number;
  skipDelayDuration?: number;
}

const DEFAULT_DELAY_MS = 700;
const DEFAULT_SKIP_DELAY_MS = 300;

export type OpenKind = "delayed-open" | "instant-open";

export interface LiveHandlers {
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

export const TooltipGroupContext = createContext<TooltipGroupValue>({
  delayDuration: DEFAULT_DELAY_MS,
  group: createGroup(),
  skipDelayDuration: DEFAULT_SKIP_DELAY_MS,
});

function clearSkipTimer(group: TooltipGroup): void {
  if (group.skipTimer === null) return;
  clearTimeout(group.skipTimer);
  group.skipTimer = null;
}

export function groupOpened(
  group: TooltipGroup,
  live: RefObject<LiveHandlers>,
) {
  const previous = group.active;
  group.active = live;
  if (previous && previous !== live) previous.current.close();
  clearSkipTimer(group);
  group.instant = true;
}

export function groupClosed(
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
