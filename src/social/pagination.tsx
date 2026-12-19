import type { JSX } from "react";
import { cn, TONES } from "@/design/tokens";
import { Button } from "@/design/primitives/button";

const SHAPE = "rounded-full px-5 h-control-sm text-body font-medium";

export function ShowMore({
  className = SHAPE,
  onClick,
  pending,
}: {
  className?: string;
  onClick: () => void;
  pending: boolean;
}): JSX.Element {
  return (
    <Button
      aria-busy={pending || undefined}
      className={cn(
        TONES.neutral,
        className,
        "self-center disabled:opacity-50",
      )}
      disabled={pending}
      onClick={onClick}
    >
      {pending ? "Loading…" : "Show more"}
    </Button>
  );
}
