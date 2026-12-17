"use client";

import type { ComponentProps, JSX } from "react";
import { Toggle as Base } from "@base-ui/react/toggle";
import { Button } from "@/design/primitives/button";

type ButtonProps = Extract<ComponentProps<typeof Button>, { href?: undefined }>;

type ToggleProps = ButtonProps & {
  onPressedChange?: (pressed: boolean) => void;
  pressed: boolean;
};

export function Toggle({
  intent,
  onPressedChange,
  pressed,
  ...props
}: ToggleProps): JSX.Element {
  return (
    <Base
      onPressedChange={(next) => onPressedChange?.(next)}
      pressed={pressed}
      render={
        <Button
          {...props}
          intent={intent == null ? intent : pressed ? "accent" : intent}
        />
      }
    />
  );
}
