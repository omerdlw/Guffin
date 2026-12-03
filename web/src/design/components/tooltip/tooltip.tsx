"use client";

import { cloneElement, isValidElement, type ReactNode } from "react";
import { tipProps, type TipSide as Side, TOOLTIP_PARTS } from "./props";

export const TOOLTIP = {
  content: TOOLTIP_PARTS.content(),
  dock:
    // eslint-disable-next-line no-restricted-syntax -- Z_INDEX.TOOLTIP
    "z-200",
  ink: TOOLTIP_PARTS.label(),
  meta: "ml-1.5 text-nowrap text-ink-muted tabular-nums",
} as const;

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
