"use client";

import type { CSSProperties, JSX } from "react";
import { isRated, STAR_GAP } from "./model";
import { STAR_PATH } from "@/design/primitives/rating";
import { cn } from "@/design/tokens";

export function Star({
  className,
  fill,
  size = 13,
}: {
  className?: string;
  fill: number;
  size?: number;
}): JSX.Element {
  const lit = fill >= 0.5;
  return (
    <span
      aria-hidden="true"
      className={cn("relative inline-flex shrink-0", className)}
      style={{ height: size, width: size }}
    >
      <svg className="absolute inset-0 fill-fill-pressed" viewBox="0 0 24 24">
        <path d={STAR_PATH} />
      </svg>
      {lit ? (
        <svg
          className="absolute inset-0 fill-rated"
          style={fill >= 1 ? undefined : { clipPath: "inset(0 50% 0 0)" }}
          viewBox="0 0 24 24"
        >
          <path d={STAR_PATH} />
        </svg>
      ) : null}
    </span>
  );
}

export function RatingStars({
  className,
  offClassName = "bg-fill-pressed",
  rating,
  size = 13,
}: {
  className?: string;
  offClassName?: string;
  rating: number | null;
  size?: number;
}): JSX.Element {
  if (!isRated(rating)) {
    return (
      <span aria-label="No rating" className="text-content-tertiary">
        —
      </span>
    );
  }

  const value = Math.min(5, Math.max(0, rating));
  const whole = Math.floor(value);
  const half = value - whole >= 0.5;
  const width = size * 5 + STAR_GAP * 4;
  const lit = whole * (size + STAR_GAP) + (half ? size / 2 : 0);
  const mask = { "--star-size": `${size}px` } as CSSProperties;
  const ink = size * 0.1425;

  return (
    <span
      aria-label={`${value} out of 5`}
      className={cn("relative inline-block shrink-0", className)}
      role="img"
      style={{
        height: size,
        marginInline: -ink,
        verticalAlign: `calc(0.355em - ${size / 2}px)`,
        width,
      }}
      title={`${value} out of 5`}
    >
      <span
        aria-hidden="true"
        className={cn("stars absolute inset-0", offClassName)}
        style={mask}
      />
      {lit > 0 ? (
        <span
          aria-hidden="true"
          className={"stars absolute inset-0 bg-rated"}
          style={{ ...mask, clipPath: `inset(0 ${width - lit}px 0 0)` }}
        />
      ) : null}
    </span>
  );
}
