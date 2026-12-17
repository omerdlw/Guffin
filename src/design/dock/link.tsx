"use client";

import type { JSX, MouseEvent, ReactNode } from "react";
import NextLink from "next/link";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { cn } from "@/design/tokens/recipe";
import {
  linkVariants,
  type LinkVariants,
  type NextLinkProps,
} from "@/design/primitives/button";

function useDockLinkClick(href: string, onNavigated?: () => void) {
  const { navigate } = useDockActions();

  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey)
      return;
    event.preventDefault();
    void navigate(href).then((committed) => {
      if (committed) onNavigated?.();
    });
  };
}

type DockLinkProps = Omit<NextLinkProps, "onClick" | "prefetch"> &
  LinkVariants & {
    disabled?: boolean;
    onNavigated?: () => void;
  };

const preventDefault = (event: MouseEvent<HTMLAnchorElement>) =>
  event.preventDefault();

export function DockLink({
  className,
  disabled = false,
  href,
  onNavigated,
  variant,
  ...props
}: DockLinkProps): JSX.Element {
  const onClick = useDockLinkClick(href, onNavigated);
  return (
    <NextLink
      {...props}
      aria-disabled={disabled || undefined}
      className={cn(
        variant && linkVariants({ variant }),
        disabled && "pointer-events-none",
        className,
      )}
      href={href}
      onClick={disabled ? preventDefault : onClick}
      prefetch={false}
      tabIndex={disabled ? -1 : props.tabIndex}
    />
  );
}

export function FactLink({
  children,
  href,
  label,
  ...rest
}: {
  children: ReactNode;
  href: string;
  label: string;
} & Record<`data-${string}`, string | undefined>): JSX.Element {
  return (
    <DockLink aria-label={label} href={href} variant="hairline" {...rest}>
      {children}
    </DockLink>
  );
}
