"use client";

import type { CSSProperties, JSX, Ref } from "react";
import { OTPField as Base } from "@base-ui/react/otp-field";
import { cn } from "@/design/tokens/recipe";

/*
 * A one-time code, one box per digit. Base UI moves between the boxes and
 * takes a pasted code.
 */
export function OtpField({
  boxProps,
  disabled,
  firstRef,
  invalid = false,
  label,
  length,
  onValueChange,
  value,
}: {
  /** Spread on every box, for a stage to bring them in one by one. */
  boxProps?: object;
  disabled?: boolean;
  firstRef?: Ref<HTMLInputElement>;
  invalid?: boolean;
  label: string;
  length: number;
  onValueChange?: (value: string) => void;
  value: string;
}): JSX.Element {
  return (
    <Base.Root
      aria-label={label}
      className="grid grid-cols-6 gap-2 @[280px]:gap-2.5"
      disabled={disabled}
      length={length}
      onValueChange={(next) => onValueChange?.(next)}
      value={value}
    >
      {Array.from({ length }, (_, index) => (
        <Base.Input
          {...boxProps}
          aria-invalid={invalid || undefined}
          aria-label={`${label}, digit ${index + 1}`}
          className={cn(
            "otp-box ui-fade h-control-lg w-full min-w-0 rounded-inset bg-fill text-center text-title text-content tabular-nums ring-1 ring-border ring-inset",
            "hover:bg-fill-hover hover:ring-border-strong focus:bg-fill-hover focus:ring-border-control data-filled:bg-fill-pressed data-filled:ring-border-control",
            invalid && "text-danger ring-danger/40",
          )}
          key={index}
          ref={index === 0 ? firstRef : undefined}
          style={{ "--i": index } as CSSProperties}
        />
      ))}
    </Base.Root>
  );
}
