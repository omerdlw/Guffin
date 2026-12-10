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
import { cn, recipe, type RecipeProps } from "@/design/tokens/recipe";
import { SKELETON } from "@/design/primitives/skeleton";
import { Loader, STACKED } from "@/design/primitives/loader";

const BUTTON_TONES = {
  ...TONES,
  neutral: `${TONES.neutral} liquid-control`,
  outline: `${TONES.outline} liquid-control liquid-control-clear`,
  lit: `${TONES.neutral} liquid-control liquid-control-lit text-content hover:text-content`,
} as const;

const BUTTON_SIZES = {
  xs: "h-control-xs gap-1 px-2.5 type-label",
  sm: "h-control-sm gap-1.5 px-3.5 type-meta",
  chrome: "h-control-chrome gap-2 px-4 type-control",
  md: "h-control-md gap-2 px-4 type-control",
  lg: "h-control-lg gap-2.5 px-5 type-body",
} as const;

export const BUTTON = {
  root: recipe({
    base: [
      "choreo-button liquid-touch center relative inline-flex cursor-pointer items-center justify-center font-medium select-none outline-none",
      STATE.disabled,
      STATE.busy,
    ],
    variants: {
      intent: BUTTON_TONES,
      size: BUTTON_SIZES,
      shape: {
        card: "rounded-card",
        pill: "rounded-full",
        thumb: "rounded-thumb",
      },
      icon: { false: "", true: "shrink-0 px-0" },
      width: { auto: "", full: "w-full", fill: "min-w-0 flex-1" },
    },
    compoundVariants: [
      { icon: true, size: "xs", class: "size-control-xs" },
      { icon: true, size: "sm", class: "size-control-sm" },
      { icon: true, size: "chrome", class: "size-control-chrome" },
      { icon: true, size: "md", class: "size-control-md" },
      { icon: true, size: "lg", class: "size-control-lg" },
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
    base: "disabled:cursor-not-allowed disabled:opacity-50 disabled:aria-busy:cursor-wait disabled:aria-busy:opacity-100",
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
      aria-busy={loading ? true : undefined}
      className={classes}
      disabled={disabled || loading}
      ref={ref}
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
        BUTTON_SHAPES[shape],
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
  card: "rounded-card",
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
