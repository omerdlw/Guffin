"use client";

import type { JSX, ReactNode } from "react";
import { Field as Base } from "@base-ui/react/field";
import { cn } from "@/design/tokens/recipe";

export function Field({
  children,
  className,
  error,
  hideLabel = false,
  hint,
  label,
}: {
  children: ReactNode;
  className?: string;
  error?: ReactNode;
  hideLabel?: boolean;
  hint?: ReactNode;
  label: ReactNode;
}): JSX.Element {
  return (
    <Base.Root
      className={cn("flex min-w-0 flex-col gap-1.5", className)}
      invalid={error ? true : undefined}
    >
      <Base.Label
        className={cn(
          "px-1 text-footnote font-medium text-content-secondary",
          hideLabel && "sr-only",
        )}
      >
        {label}
      </Base.Label>
      {children}
      {error ? (
        <Base.Error className="px-1 text-footnote text-danger" match>
          {error}
        </Base.Error>
      ) : hint ? (
        <Base.Description className="px-1 text-footnote text-content-tertiary">
          {hint}
        </Base.Description>
      ) : null}
    </Base.Root>
  );
}
