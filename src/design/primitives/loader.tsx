import type { ReactNode } from "react";
import { recipe } from "@/design/tokens/recipe";
import { Glyph } from "@/design/primitives/icon";

const LOADING = "Loading";
const SPINNER_ICON = "svg-spinners:90-ring-with-bg";

export const STACKED = {
  label: recipe({ base: "invisible col-start-1 row-start-1 select-none" }),
  overlay: recipe({ base: "center col-start-1 row-start-1" }),
} as const;

export const LOADER = {
  root: recipe({
    base: "pointer-events-none shrink-0 leading-none select-none",
    variants: {
      over: {
        false: "inline-flex h-[1em] items-center justify-center",
        true: "inline-grid place-items-center",
      },
    },
    defaultVariants: { over: false },
  }),
  label: STACKED.label,
  overlay: STACKED.overlay,
  dots: recipe({ base: "ui-dots [--loader-size:14px]" }),
  dot: recipe({ base: "ui-dot" }),
  spinner: recipe({
    base: "inline-flex items-center justify-center align-middle leading-none",
  }),
  icon: recipe({ base: "center size-3.75 text-[15px]" }),
} as const;

interface LoaderProps {
  children?: ReactNode;
  className?: string;
  color?: string;
  size?: number;
}

function Dots({ color, size }: { color?: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className={LOADER.dots()}
      style={{
        color,
        ...(size === undefined ? null : { "--loader-size": `${size}px` }),
      }}
    >
      <span className={LOADER.dot()} />
      <span className={LOADER.dot()} />
      <span className={LOADER.dot()} />
    </span>
  );
}

export function Loader({ children, className, color, size }: LoaderProps) {
  const over = Boolean(children);
  return (
    <span
      aria-label={LOADING}
      className={LOADER.root({ over, className })}
      role="status"
    >
      {over ? (
        <>
          <span className={LOADER.label()}>{children}</span>
          <span className={LOADER.overlay()}>
            <Dots color={color} size={size} />
          </span>
        </>
      ) : (
        <Dots color={color} size={size} />
      )}
    </span>
  );
}

interface SpinnerProps {
  className?: string;
  icon?: string;
  size?: number;
}

export function Spinner({ className, icon, size }: SpinnerProps) {
  return (
    <span
      aria-label={LOADING}
      className={LOADER.spinner({ className })}
      role="status"
    >
      <Glyph
        className={LOADER.icon()}
        icon={icon ?? SPINNER_ICON}
        size={size}
      />
    </span>
  );
}
