import type { JSX } from "react";
import { cn, TONES } from "@/design/tokens";
import { DockLink } from "@/design/dock/link";
import { Button } from "@/design/primitives/button";
import { cursorProps } from "@/motion/effects/cursor-props";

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

interface PageNavItem {
  current?: boolean;
  href: string;
  key: string;
  label: string;
}

export function PageNav({
  className,
  items,
  label,
}: {
  className?: string;
  items: readonly PageNavItem[];
  label: string;
}): JSX.Element {
  return (
    <nav
      aria-label={label}
      className={cn(
        "glass-sheer flex rounded-full p-1 [--glass-shadow:0_0_transparent]",
        className,
      )}
    >
      <ul className="flex flex-wrap items-center justify-center">
        {items.map((item) => (
          <li className="flex" key={item.key}>
            <DockLink
              aria-current={item.current ? "page" : undefined}
              className={cn(
                "center h-control-md rounded-full px-4 text-body font-medium whitespace-nowrap tabular-nums",
                item.current
                  ? "text-content"
                  : "text-content/50 hover:text-content/80",
              )}
              {...cursorProps({ fit: "snug" })}
              href={item.href}
            >
              {item.label}
            </DockLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
