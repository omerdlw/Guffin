import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ComponentProps,
  JSX,
  ReactNode,
  Ref,
} from "react";
import NextLink from "next/link";
import { splitVariants } from "@omerdlw/base-framework/recipes";
import { INLINE_LINK, STATE, TONE, TONES } from "@/design/tokens/tones";
import { CONTROL_BOX, type ControlSize } from "@/design/tokens/shape";
import { cn, recipe, type RecipeProps } from "@/design/tokens/recipe";
import { SKELETON } from "@/design/primitives/skeleton";
import { Loader, STACKED } from "@/design/primitives/loader";

/* A neutral button lies on the page: its fill, and the shared rim for an edge. */
const BUTTON_TONES = {
  ...TONES,
  neutral:
    "glass-control bg-fill text-content-secondary hover:bg-fill-hover hover:text-content",
} as const;

const sizes = <T,>(of: (box: (typeof CONTROL_BOX)[ControlSize]) => T) => ({
  xs: of(CONTROL_BOX.xs),
  sm: of(CONTROL_BOX.sm),
  md: of(CONTROL_BOX.md),
  lg: of(CONTROL_BOX.lg),
});

const BUTTON_SIZES = sizes((box) =>
  [box.height, box.gap, box.px, box.lead, box.text].join(" "),
);

export const BUTTON = {
  root: recipe({
    base: [
      "hit choreo-button liquid-touch center relative inline-flex cursor-pointer items-center justify-center font-medium select-none outline-none",
      STATE.disabled,
      STATE.busy,
    ],
    variants: {
      intent: BUTTON_TONES,
      size: BUTTON_SIZES,
      shape: { card: "", pill: "rounded-full", thumb: "rounded-thumb" },
      icon: { false: "", true: "shrink-0 px-0" },
      width: { auto: "", full: "w-full", fill: "min-w-0 flex-1" },
    },
    compoundVariants: [
      ...(["xs", "sm", "md", "lg"] as const).flatMap((size) => [
        { icon: true, size, class: CONTROL_BOX[size].square },
        { shape: "card" as const, size, class: CONTROL_BOX[size].radius },
      ]),
    ],
    defaultVariants: {
      icon: false,
      intent: "neutral",
      shape: "card",
      size: "md",
      width: "auto",
    },
  }),
  bare: recipe({
    base: "disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-wait disabled:aria-busy:opacity-100",
  }),
  busy: recipe({ base: "inline-grid place-items-center" }),
  busyLabel: STACKED.label,
  busySpinner: STACKED.overlay,
} as const;

type ButtonVariants = RecipeProps<typeof BUTTON.root>;

interface ButtonBaseProps extends ButtonVariants {
  children?: ReactNode;
  className?: string;
  loading?: boolean;
}

type ButtonElementProps = ButtonBaseProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & {
    href?: undefined;
    ref?: Ref<HTMLButtonElement>;
  };

type ButtonLinkProps = ButtonBaseProps &
  Omit<ComponentProps<typeof NextLink>, "className" | "href" | "ref"> & {
    href: string;
    ref?: Ref<HTMLAnchorElement>;
  };

type ButtonProps = ButtonElementProps | ButtonLinkProps;

export function Button({
  children,
  className,
  loading = false,
  ...props
}: ButtonProps) {
  const [variants, element] = splitVariants(
    props as Record<string, unknown>,
    BUTTON.root,
  );
  const classes =
    variants.intent == null
      ? BUTTON.bare({ className })
      : BUTTON.root({ ...variants, className });
  const content = loading ? (
    <span className={BUTTON.busy()}>
      <span className={BUTTON.busyLabel()}>{children}</span>
      <span className={BUTTON.busySpinner()}>
        <Loader />
      </span>
    </span>
  ) : (
    children
  );

  if (element.href != null) {
    const { ref, ...link } = element as Omit<
      ButtonLinkProps,
      keyof ButtonBaseProps
    >;
    return (
      <NextLink
        scroll={false}
        {...link}
        aria-busy={loading ? true : undefined}
        className={classes}
        ref={ref}
        // The glass engine lights the element (`style`) as soon as it is on the
        // page, which can be before React has hydrated it.
        suppressHydrationWarning
      >
        {content}
      </NextLink>
    );
  }

  const {
    disabled = false,
    ref,
    type = "button",
    ...button
  } = element as Omit<ButtonElementProps, keyof ButtonBaseProps>;
  return (
    <button
      {...button}
      // Busy is not disabled: the button keeps the focus it was pressed with
      // and refuses a second press.
      aria-busy={loading ? true : undefined}
      aria-disabled={loading ? true : button["aria-disabled"]}
      className={classes}
      disabled={loading ? false : disabled}
      onClick={loading ? (event) => event.preventDefault() : button.onClick}
      ref={ref}
      suppressHydrationWarning
      type={type}
    >
      {content}
    </button>
  );
}

export function SkeletonButton({
  className,
  icon = false,
  label,
  shape = "pill",
  size = "md",
}: {
  className?: string;
  icon?: boolean | number;
  label?: string;
  shape?: "card" | "pill" | "thumb";
  size?: keyof typeof BUTTON_SIZES;
}): JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={cn(
        SKELETON.block,
        BUTTON_SIZES[size],
        shape === "card" ? CONTROL_BOX[size].radius : BUTTON_SHAPES[shape],
        "inline-flex shrink-0 items-center justify-center font-medium text-transparent select-none",
        !label && `aspect-square px-0`,
        className,
      )}
    >
      {icon === true ? <span className="size-4 shrink-0" /> : null}
      {typeof icon === "number" ? (
        <span className="shrink-0" style={{ height: icon, width: icon }} />
      ) : null}
      {label}
    </span>
  );
}

const BUTTON_SHAPES = {
  pill: "rounded-full",
  thumb: "rounded-thumb",
} as const;

export const linkVariants = recipe({
  base: "cursor-pointer outline-none",
  variants: {
    variant: {
      inline: INLINE_LINK,
      reveal:
        "underline decoration-transparent underline-offset-2 hover:text-content hover:decoration-current",
      hairline:
        "border-b border-content-quaternary hover:border-content-tertiary",
      label: TONE.link,
      quiet: "text-content-secondary hover:text-content",
    },
  },
  defaultVariants: { variant: "inline" },
});

export type LinkVariants = RecipeProps<typeof linkVariants>;

export type NextLinkProps = Omit<ComponentProps<typeof NextLink>, "href"> & {
  href: string;
};

type LinkProps = NextLinkProps & LinkVariants;

export function Link({ className, variant, ...props }: LinkProps): JSX.Element {
  return (
    <NextLink
      scroll={false}
      {...props}
      className={cn(variant && linkVariants({ variant }), className)}
    />
  );
}

interface ExternalLinkProps
  extends AnchorHTMLAttributes<HTMLAnchorElement>, LinkVariants {
  href: string;
  ref?: Ref<HTMLAnchorElement>;
}

export function ExternalLink({
  className,
  rel = "noopener noreferrer",
  target = "_blank",
  variant,
  ...props
}: ExternalLinkProps): JSX.Element {
  return (
    <a
      {...props}
      className={cn(variant && linkVariants({ variant }), className)}
      rel={rel}
      target={target}
    />
  );
}

interface TextButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, LinkVariants {
  ref?: Ref<HTMLButtonElement>;
}

export function TextButton({
  className,
  type = "button",
  variant = "quiet",
  ...props
}: TextButtonProps): JSX.Element {
  return (
    <button
      {...props}
      className={cn(
        linkVariants({ variant }),
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      type={type}
    />
  );
}
