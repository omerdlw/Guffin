"use client";

import type { JSX } from "react";
import { Icon } from "@/design/primitives/icon";

const SIZE = 48;
const STROKE = 3;
const RADIUS = 17;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function ProgressIcon({
  done,
  percent,
  src,
}: {
  done: boolean;
  percent: number;
  src: string;
}): JSX.Element {
  const value = Math.min(100, Math.max(0, percent));
  return (
    <div
      aria-label={done ? "Completed" : `${value}% watched`}
      className="relative size-12 shrink-0 overflow-hidden rounded-tile "
      role="img"
    >
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url("${src}")` }}
      />
      <div className="absolute inset-0 bg-scrim" />
      {!done && (
        <svg
          aria-hidden
          className="absolute inset-0 size-full -rotate-90 text-content"
          viewBox={`0 0 ${SIZE} ${SIZE}`}
        >
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            fill="none"
            r={RADIUS}
            stroke="currentColor"
            strokeOpacity={0.25}
            strokeWidth={STROKE}
          />
          <circle
            style={{
              transition:
                "stroke-dashoffset var(--spring-snappy-time) var(--spring-snappy)",
            }}
            cx={SIZE / 2}
            cy={SIZE / 2}
            fill="none"
            r={RADIUS}
            stroke="currentColor"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - value / 100)}
            strokeLinecap="round"
            strokeWidth={STROKE}
          />
        </svg>
      )}
      <span className="center absolute inset-0 text-caption text-content tabular-nums">
        {done ? <Icon icon="solar:check-read-linear" size={16} /> : `${value}%`}
      </span>
    </div>
  );
}
