"use client";

import { type HTMLAttributes, type ReactNode, type Ref, useState } from "react";
import { recipe } from "@/design/tokens/recipe";
import { Image } from "@/design/primitives/image";

export const AVATAR = {
  root: recipe({
    base: "relative inline-flex size-9 shrink-0 items-center justify-center overflow-hidden bg-fill-hover text-content-secondary select-none",
  }),
  image: recipe({ base: "h-full w-full object-cover" }),
  initials: recipe({
    base: "flex h-full w-full items-center justify-center text-footnote font-medium uppercase",
  }),
} as const;

const DEFAULT_ALT = "Avatar";

interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  alt?: string;
  classNames?: { root?: string; image?: string; initials?: string };
  fallback?: ReactNode;
  name?: string;
  ref?: Ref<HTMLSpanElement>;
  size?: number | string;
  src?: string | null;
}

export function Avatar({
  alt,
  children,
  className,
  classNames,
  fallback,
  name,
  ref,
  size,
  src,
  style,
  ...props
}: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const dimension = typeof size === "number" ? `${size}px` : size;
  const box = dimension ? { height: dimension, width: dimension } : null;

  return (
    <span
      ref={ref}
      style={{ ...box, ...style }}
      className={AVATAR.root({ className: [classNames?.root, className] })}
      {...props}
    >
      {src && src !== failedSrc ? (
        <Image
          src={src}
          alt={alt || name || DEFAULT_ALT}
          onError={() => setFailedSrc(src)}
          className={AVATAR.image({ className: classNames?.image })}
        />
      ) : (
        <span className={AVATAR.initials({ className: classNames?.initials })}>
          {fallback ?? children ?? initialsOf(name || alt)}
        </span>
      )}
    </span>
  );
}

function initialsOf(name?: string): string {
  const parts = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
