"use client";

import { useLayoutEffect, useRef } from "react";
import { Switch as Base } from "@base-ui/react/switch";
import {
  FEEL,
  glassDepth,
  type Goal,
  LENS_SCALE,
  motionTint,
  spring,
  swellBox,
  tintFor,
} from "@/design/liquid-glass.theme";
import { useGlassThumb } from "@/design/primitives/glass-thumb";
import { cn } from "@/design/tokens/recipe";
import { clamp } from "@/motion/core/math";

interface SwitchProps {
  "aria-label"?: string;
  "aria-labelledby"?: string;
  checked?: boolean;
  className?: string;
  disabled?: boolean;
  id?: string;
  name?: string;
  onCheckedChange?: (checked: boolean) => void;
}

const TRACK_W = 64;
const KNOB_W = 38;
const KNOB_H = 24;
const TRAVEL_PX = TRACK_W - 4 - KNOB_W;

const SWELL = LENS_SCALE - 1;
const STRIDE = 1600;

export function Switch({
  checked = false,
  className,
  disabled = false,
  onCheckedChange,
  ...props
}: SwitchProps) {
  const button = useRef<HTMLButtonElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const knob = useRef<HTMLSpanElement>(null);

  const latest = useRef({ checked, disabled, onCheckedChange });
  useLayoutEffect(() => {
    latest.current = { checked, disabled, onCheckedChange };
  });

  const pointer = useGlassThumb(
    button,
    ({ held }, root) => {
      const paint = fill.current;
      const glass = knob.current;
      if (!paint || !glass) return null;
      const x = spring(latest.current.checked ? TRAVEL_PX : 0);
      const amount = spring();
      const stretch = spring();
      const tint = spring(latest.current.checked ? 1 : 0);
      let on = latest.current.checked;
      let grab = 0;

      const draw = () => {
        const g = clamp(amount.x, 0, 1);
        const sx = 1 + SWELL * g + stretch.x;
        const sy = 1 + SWELL * g - stretch.x * 0.5;
        const moving = tintFor(motionTint(x.v, STRIDE)) || "var(--glass-tint)";
        swellBox(glass, x.x, KNOB_W, KNOB_H, sx, sy);
        glass.style.backgroundColor = `color-mix(in oklab, var(--knob) ${((1 - g) * 100).toFixed(1)}%, ${moving})`;
        glass.style.setProperty("--glass-shadow", glassDepth(g));
        paint.style.opacity = clamp(tint.x, 0, 1).toFixed(3);
      };
      draw();

      return {
        draw,
        goals: (): Goal[] => {
          const tx = held.dragging
            ? clamp(held.pointerX - grab, 0, TRAVEL_PX)
            : on
              ? TRAVEL_PX
              : 0;
          if (Math.abs(x.x - tx) < 1) held.trip = false;
          const lit = held.pressed || held.dragging || held.trip;
          return [
            [x, tx, held.dragging ? FEEL.drag : FEEL.slide],
            [amount, lit ? 1 : 0, lit ? FEEL.glassOn : FEEL.glassOff],
            [stretch, clamp(Math.abs(x.v) / STRIDE, 0, 0.2), FEEL.jelly],
            [tint, x.x > TRAVEL_PX / 2 ? 1 : 0, FEEL.glassOff],
          ];
        },
        local: (clientX) => clientX - root.getBoundingClientRect().left - 2,
        press: (at) => {
          if (latest.current.disabled) return false;
          held.pressed = true;
          grab = at >= x.x && at <= x.x + KNOB_W ? at - x.x : KNOB_W / 2;
          return true;
        },
        release: (cancel) => {
          const next = cancel
            ? on
            : held.dragging
              ? x.x + KNOB_W / 2 > (TRAVEL_PX + KNOB_W) / 2
              : !on;
          held.trip = held.dragging || next !== on;
          on = next;
          if (next !== latest.current.checked) {
            latest.current.onCheckedChange?.(next);
          }
        },
        sync: () => {
          if (latest.current.checked !== on) held.trip = true;
          on = latest.current.checked;
        },
      };
    },
    { chosen: checked, count: 2 },
  );

  return (
    <Base.Root
      {...props}
      {...pointer}
      checked={checked}
      className={cn(
        "hit group relative inline-flex h-7 w-16 shrink-0 cursor-pointer touch-pan-y rounded-full select-none data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      data-cursor="point"
      disabled={disabled}
      nativeButton
      onCheckedChange={(next) => onCheckedChange?.(next)}
      onClick={(event) => {
        // A pointer click has already been committed by the thumb on release;
        // Base UI answers only the keyboard.
        if (event.detail !== 0) event.preventBaseUIHandler();
      }}
      ref={button}
      render={<button type="button" />}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full bg-fill-pressed ring-1 ring-border ring-inset group-hover:ring-border-strong"
      >
        <span
          className="absolute inset-0 rounded-full bg-action"
          ref={fill}
          style={{ opacity: checked ? 1 : 0 }}
        />
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "glass-lens pointer-events-none absolute top-0.5 left-0.5 h-6 w-9.5 rounded-full [--glass-bend:0.18] [--glass-shadow:0_1px_3px_rgb(0_0_0/0.2)] [--glass-tint:rgb(255_255_255/0.04)]",
          checked
            ? "[--knob:var(--color-content-inverse)]"
            : "[--knob:var(--color-content)]",
        )}
        ref={knob}
        style={{
          backgroundColor: "var(--knob)",
          transform: `translateX(${checked ? TRAVEL_PX : 0}px)`,
        }}
      />
    </Base.Root>
  );
}
