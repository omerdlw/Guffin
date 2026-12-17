import type {
  InputHTMLAttributes,
  ReactNode,
  Ref,
  TextareaHTMLAttributes,
} from "react";
import { Field } from "@base-ui/react/field";
import { Input as Control } from "@base-ui/react/input";
import { splitVariants } from "@omerdlw/base-framework/recipes";
import { cn, recipe, type RecipeProps } from "@/design/tokens/recipe";
import { Icon } from "@/design/primitives/icon";
import { CONTROL_BOX, type ControlSize } from "@/design/tokens/shape";
import { cursorProps } from "@/motion/cursor/props";

const box = (size: ControlSize) => {
  const { height, px, gap, text } = CONTROL_BOX[size];
  return [height, px, gap, text].join(" ");
};

export const INPUT = {
  field: recipe({
    base: "min-w-0 outline-none disabled:cursor-not-allowed",
    variants: {
      appearance: {
        field: [
          "ui-fade glass-control liquid-touch liquid-field relative flex w-full cursor-text items-center bg-fill text-content",
          "hover:bg-fill-hover focus-within:bg-fill-hover",
          "aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
        ],
        bare: "w-full placeholder:text-content-tertiary disabled:opacity-50",
      },
      size: {
        xs: box("xs"),
        sm: box("sm"),
        md: box("md"),
        lg: box("lg"),
      },
      shape: { card: "", pill: "rounded-full" },
    },
    compoundVariants: (["xs", "sm", "md", "lg"] as const).map((size) => ({
      shape: "card" as const,
      size,
      class: CONTROL_BOX[size].radius,
    })),
    defaultVariants: { appearance: "field", shape: "card" },
  }),
  control: recipe({
    base: "h-full min-w-0 flex-1 bg-transparent text-inherit outline-none placeholder:text-content-tertiary group-hover/input:placeholder:text-content-secondary group-focus-within/input:placeholder:text-content-secondary disabled:cursor-not-allowed",
  }),
  glyph: recipe({
    base: "pointer-events-none shrink-0 text-content-tertiary group-hover/input:text-content-secondary group-focus-within/input:text-content",
  }),
  end: recipe({
    base: "flex shrink-0 items-center gap-1",
    variants: {
      size: { xs: "-mr-1.5", sm: "-mr-2", md: "-mr-3", lg: "-mr-4" },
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
      {...cursorProps({ mode: "text" })}
      style={style}
    >
      {start ??
        (icon ? (
          <Icon
            className={INPUT.glyph()}
            icon={icon}
            size={CONTROL_BOX[size ?? "md"].icon}
          />
        ) : null)}
      <Control
        ref={ref}
        type={type}
        className={INPUT.control()}
        {...(rest as object)}
      />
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
  // A textarea has no size of its own, so the size table gives it no radius.
  const radius = variants.shape === "pill" ? "" : CONTROL_BOX.md.radius;
  if (variants.appearance === "bare") {
    return (
      <textarea
        ref={ref}
        className={INPUT.field({
          ...variants,
          className: [radius, className],
        })}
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
        className: [INPUT.area(), radius, className],
      })}
      {...cursorProps({ mode: "text" })}
      style={style}
    >
      <Field.Control
        className={cn(INPUT.control(), INPUT.areaControl())}
        render={<textarea ref={ref} style={sizing} {...rest} />}
      />
    </label>
  );
}
