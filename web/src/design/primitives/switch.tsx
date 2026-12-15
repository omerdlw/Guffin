"use client";

import { Switch as Base } from "@base-ui/react/switch";
import { cn } from "@/design/tokens/recipe";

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

/*
 * Base UI owns the state, the keyboard and the ARIA; CSS moves the knob. The
 * knob slides on `transform` and swells a little while pressed: nothing here
 * is laid out again once it is drawn.
 */
export function Switch({
  checked = false,
  className,
  disabled = false,
  onCheckedChange,
  ...props
}: SwitchProps) {
  return (
    <Base.Root
      {...props}
      checked={checked}
      className={cn(
        "hit group relative inline-flex h-7 w-16 shrink-0 cursor-pointer touch-pan-y rounded-full select-none data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      data-cursor="point"
      disabled={disabled}
      nativeButton
      onCheckedChange={(next) => onCheckedChange?.(next)}
      render={<button type="button" />}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full bg-fill-pressed ring-1 ring-border ring-inset group-hover:ring-border-strong"
      >
        <span className="ui-thumb absolute inset-0 rounded-full bg-action opacity-0 group-data-checked:opacity-100" />
      </span>
      <Base.Thumb
        className={cn(
          "glass-lens pointer-events-none absolute top-0.5 left-0.5 h-6 w-9.5 rounded-full bg-(--knob) [--glass-bend:0.18] [--glass-shadow:0_1px_3px_rgb(0_0_0/0.2)] [--glass-tint:rgb(255_255_255/0.04)] [--knob:var(--color-content)]",
          "ui-thumb group-active:scale-110",
          "data-checked:translate-x-5.5 data-checked:[--knob:var(--color-content-inverse)]",
        )}
      />
    </Base.Root>
  );
}
