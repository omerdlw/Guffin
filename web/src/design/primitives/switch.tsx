"use client";

import { useLayoutEffect, useRef } from "react";
import { Switch as Base } from "@base-ui/react/switch";
import {
  FEEL,
  glassThumb,
  type Goal,
  LENS_SCALE,
  motionTint,
  spring,
  THUMB_SWELL,
  thumbTurnsToGlass,
  tintFor,
} from "@/design/liquid-glass.theme";
import { useGlassThumb } from "@/design/primitives/glass-thumb";
import { cn } from "@/design/tokens/recipe";
import { CONTROL, CONTROL_BOX } from "@/design/tokens/shape";
import { clamp } from "@/motion/core/math";
import { cursorProps } from "@/motion/effects/cursor-props";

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

/* The track is the sm control rung; the knob sits 2px inside it. */
const TRACK_H = CONTROL.sm;
const TRACK_W = 72;
const KNOB_H = TRACK_H - 4;
const KNOB_W = 44;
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
      const lens = glassThumb(glass);
      lens.lay(KNOB_W, KNOB_H);
      // Where the knob cannot turn to glass it stays solid: it slides, unswollen.
      const turns = thumbTurnsToGlass();
      const x = spring(latest.current.checked ? TRAVEL_PX : 0);
      const amount = spring();
      const stretch = spring();
      const tint = spring(latest.current.checked ? 1 : 0);
      let on = latest.current.checked;
      let grab = 0;

      const draw = () => {
        const g = clamp(amount.x, 0, 1);
        const sx =
          1 + Math.min(SWELL * g * KNOB_W, THUMB_SWELL) / KNOB_W + stretch.x;
        const sy =
          1 +
          Math.min(SWELL * g * KNOB_H, THUMB_SWELL) / KNOB_H -
          stretch.x * 0.5;
        const moving = tintFor(motionTint(x.v, STRIDE)) || "var(--glass-tint)";
        const [w, h] = [KNOB_W * sx, KNOB_H * sy];
        lens.place(x.x - (w - KNOB_W) / 2, -(h - KNOB_H) / 2, w, h);
        lens.glass(g);
        lens.tint(
          `color-mix(in oklab, var(--knob) ${Math.round((1 - g) * 100)}%, ${moving})`,
        );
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
          const lit = turns && (held.pressed || held.dragging || held.trip);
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
        CONTROL_BOX.sm.height,
        "hit group relative inline-flex w-18 shrink-0 cursor-pointer touch-pan-y rounded-full select-none data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...cursorProps({ mode: "point" })}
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
          "glass-lens glass-thumb pointer-events-none absolute top-0.5 left-0.5 rounded-full [--glass-bend:0.18] [--glass-tint:color-mix(in_srgb,var(--color-content)_4%,transparent)]",
          checked
            ? "[--knob:var(--color-content-inverse)]"
            : "[--knob:var(--color-content)]",
        )}
        ref={knob}
        style={{
          backgroundColor: "var(--knob)",
          height: KNOB_H,
          width: KNOB_W,
          transform: `translateX(${checked ? TRAVEL_PX : 0}px)`,
        }}
      />
    </Base.Root>
  );
}
