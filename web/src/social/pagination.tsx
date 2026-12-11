import type { JSX } from "react";
import { cn, DockLink } from "@/design";
import { TONE, TONES } from "@/design/tokens";

const SHAPE = "rounded-full px-fib-4 h-control-sm text-body font-medium";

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
    <button
      aria-busy={pending || undefined}
      className={cn(
        TONES.outline,
        className,
        "self-center disabled:opacity-50",
      )}
      disabled={pending}
      onClick={onClick}
      type="button"
    >
      {pending ? "Loading…" : "Show more"}
    </button>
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
    <nav aria-label={label} className={cn(TONE.bar, "flex p-1", className)}>
      <ul className="flex flex-wrap items-center justify-center">
        {items.map((item) => (
          <li className="flex" key={item.key}>
            <DockLink
              aria-current={item.current ? "page" : undefined}
              className={cn(
                "center h-control-md rounded-full px-4 text-body font-medium whitespace-nowrap tabular-nums",
                item.current
                  ? "text-content"
                  : "text-content-tertiary hover:text-content-secondary",
              )}
              data-cursor-fit="snug"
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
