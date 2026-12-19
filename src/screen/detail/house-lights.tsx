"use client";

import { createHold } from "@omerdlw/base-framework/hooks";

const DIM_LEVEL = 0.618;

const dim = createHold();

export const isPageDimmed = dim.held;

export const useDimPage = dim.useHold;

export function PageDim() {
  const dimmed = dim.useHeld();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 bg-surface"
      style={{ opacity: dimmed ? DIM_LEVEL : 0 }}
    />
  );
}
