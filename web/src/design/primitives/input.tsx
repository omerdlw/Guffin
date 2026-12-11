import type {
  InputHTMLAttributes,
  ReactNode,
  Ref,
  TextareaHTMLAttributes,
} from "react";
import { splitVariants } from "@omerdlw/base-framework/recipes";
import { cn, recipe, type RecipeProps } from "@/design/tokens/recipe";
import { Icon } from "@/design/primitives/icon";

export const INPUT = {
  field: recipe({
    base: "min-w-0 outline-none disabled:cursor-not-allowed",
    variants: {
      appearance: {
        field: [
          "ui-fade liquid-control liquid-touch liquid-field relative flex w-full cursor-text items-center gap-2 bg-fill text-content ring-1 ring-border ring-inset",
          "hover:bg-fill-hover hover:ring-border-strong has-[:is(input,textarea):focus]:bg-fill-hover has-[:is(input,textarea):focus]:ring-border-control",
          "aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
        ],
        bare: "w-full placeholder:text-content-tertiary disabled:opacity-50",
      },
      size: {
        sm: "h-control-sm px-3 text-footnote",
        md: "h-control-md px-4 text-body",
        lg: "h-control-lg px-5 text-body",
      },
      shape: { card: "rounded-card", pill: "rounded-full" },
    },
    defaultVariants: { appearance: "field", shape: "card" },
  }),
  control: recipe({
    base: "h-full min-w-0 flex-1 bg-transparent text-inherit outline-none placeholder:text-content-tertiary group-hover/input:placeholder:text-content-secondary group-has-[input:focus]/input:placeholder:text-content-secondary disabled:cursor-not-allowed",
  }),
  glyph: recipe({
    base: "pointer-events-none shrink-0 text-content-tertiary group-hover/input:text-content-secondary group-has-[input:focus]/input:text-content",
  }),
  end: recipe({
    base: "flex shrink-0 items-center gap-1",
    variants: {
      size: { sm: "-mr-2", md: "-mr-3", lg: "-mr-4" },
    },
    defaultVariants: { size: "md" },
  }),
  area: recipe({
    base: "h-auto items-stretch px-0",
  }),
  areaControl: recipe({
    base: "block w-full min-h-control-lg resize-none px-4 py-3 text-body leading-6",
  }),
} as const;

type InputVariants = RecipeProps<typeof INPUT.field>;

interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size">, InputVariants {
  end?: ReactNode;
  icon?: string;
  ref?: Ref<HTMLInputElement>;
  start?: ReactNode;
}

export function Input({
  className,
  end,
  icon,
  ref,
  size = "md",
  start,
  style,
  type = "text",
  ...props
}: InputProps) {
  const [variants, rest] = splitVariants({ size, ...props }, INPUT.field) as [
    InputVariants,
    Omit<typeof props, keyof InputVariants>,
  ];
  if (variants.appearance === "bare") {
    return (
      <input
        ref={ref}
        type={type}
        className={INPUT.field({ ...variants, className })}
        style={style}
        {...rest}
      />
    );
  }
  return (
    <label
      aria-disabled={rest.disabled || undefined}
      className={INPUT.field({
        ...variants,
        className: ["group/input", className],
      })}
      data-cursor="text"
      style={style}
    >
      {start ??
        (icon ? (
          <Icon className={INPUT.glyph()} icon={icon} size={16} />
        ) : null)}
      <input ref={ref} type={type} className={INPUT.control()} {...rest} />
      {end ? <span className={INPUT.end({ size })}>{end}</span> : null}
    </label>
  );
}

interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement>, InputVariants {
  maxHeight?: number;
  minHeight?: number;
  ref?: Ref<HTMLTextAreaElement>;
}

export function Textarea({
  className,
  maxHeight,
  minHeight,
  ref,
  style,
  ...props
}: TextareaProps) {
  const [variants, rest] = splitVariants(props, INPUT.field) as [
    InputVariants,
    Omit<typeof props, keyof InputVariants>,
  ];
  const sizing = { maxHeight, minHeight };
  if (variants.appearance === "bare") {
    return (
      <textarea
        ref={ref}
        className={INPUT.field({ ...variants, className })}
        style={{ ...sizing, ...style }}
        {...rest}
      />
    );
  }
  return (
    <label
      aria-disabled={rest.disabled || undefined}
      className={INPUT.field({
        ...variants,
        className: [INPUT.area(), className],
      })}
      data-cursor="text"
      style={style}
    >
      <textarea
        ref={ref}
        className={cn(INPUT.control(), INPUT.areaControl())}
        style={sizing}
        {...rest}
      />
    </label>
  );
}
