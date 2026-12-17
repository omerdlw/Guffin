import type { JSX } from "react";
import { Icon } from "@/design/primitives/icon";

const RADIUS = 7;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** A small ring that fills with progress; a check at 100%. */
export function ProgressRing({
  size = 18,
  value,
}: {
  size?: number;
  value: number;
}): JSX.Element {
  if (value >= 100) {
    return <Icon aria-hidden icon="solar:check-bold" size={size} />;
  }
  return (
    <svg aria-hidden="true" height={size} viewBox="0 0 18 18" width={size}>
      <circle
        cx="9"
        cy="9"
        fill="none"
        opacity="0.3"
        r={RADIUS}
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle
        cx="9"
        cy="9"
        fill="none"
        r={RADIUS}
        stroke="currentColor"
        strokeDasharray={`${(CIRCUMFERENCE * value) / 100} ${CIRCUMFERENCE}`}
        strokeLinecap="round"
        strokeWidth="2"
        transform="rotate(-90 9 9)"
      />
    </svg>
  );
}
