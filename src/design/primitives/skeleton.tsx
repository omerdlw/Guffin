import { type CSSProperties, Fragment, type JSX, type ReactNode } from "react";
import { cn, recipe } from "@/design/tokens/recipe";

const block = recipe({
  base: "",
  variants: {
    tone: {
      block: "ui-skeleton",
      soft: "ui-skeleton-soft",
      solid: "ui-skeleton-solid",
    },
  },
  defaultVariants: { tone: "block" },
});

const line = recipe({ base: "flex h-lh items-center" });

export const SKELETON_PARTS = { block, line } as const;

export const SKELETON = {
  block: block({ tone: "block" }),
  pulse: "ui-pulse",
  soft: block({ tone: "soft" }),
  solid: block({ tone: "solid" }),
} as const;

export function SkeletonBlock({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}): JSX.Element {
  return (
    <div
      aria-hidden="true"
      className={cn(SKELETON.block, className)}
      style={style}
    />
  );
}

export function SkeletonLines({
  className,
  height = "0.62em",
  phone,
  widths,
}: {
  className?: string;
  height?: string;
  phone?: readonly string[];
  widths: readonly string[];
}): JSX.Element {
  if (phone) {
    return (
      <>
        <SkeletonLines
          className={cn(className, "sm:hidden")}
          height={height}
          widths={phone}
        />
        <SkeletonLines
          className={cn(className, "hidden sm:block")}
          height={height}
          widths={widths}
        />
      </>
    );
  }

  return (
    <div aria-hidden="true" className={className}>
      {widths.map((width, index) => (
        <div className={line()} key={index}>
          <SkeletonBlock className="rounded-full" style={{ height, width }} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonText({
  as: Tag = "span",
  className,
  split = false,
  text,
}: {
  as?: "div" | "h1" | "h2" | "h3" | "p" | "span";
  className?: string;
  split?: boolean;
  text: ReactNode;
}): JSX.Element {
  return (
    <Tag aria-hidden="true" className={className}>
      <span className="ui-skeleton-text">
        {split && typeof text === "string" ? <Letters text={text} /> : text}
      </span>
    </Tag>
  );
}

function Letters({ text }: { text: string }): JSX.Element {
  return (
    <>
      {text.split(" ").map((word, index) => (
        <Fragment key={index}>
          {index > 0 ? " " : null}
          <span className="inline-block whitespace-nowrap">
            {[...word].map((letter, at) => (
              <span className="inline-block" key={at}>
                {letter}
              </span>
            ))}
          </span>
        </Fragment>
      ))}
    </>
  );
}

export const range = (count: number) =>
  Array.from({ length: count }, (_, index) => index);

export function SkeletonCircle({ size }: { size: number }): JSX.Element {
  return (
    <SkeletonBlock
      className="shrink-0 rounded-full"
      style={{ height: size, width: size }}
    />
  );
}
