"use client";

import { type ReactNode, useState } from "react";
import { Select as Base } from "@base-ui/react/select";
import { useScrollLock } from "@omerdlw/base-framework/hooks";
import { CONTROL_BOX, type ControlSize } from "@/design/tokens/shape";
import { SHELL } from "@/design/tokens/tones";
import { cn, recipe, type RecipeProps } from "@/design/tokens/recipe";
import { Icon } from "@/design/primitives/icon";
import { FollowSheet } from "@/design/primitives/highlight";

const glyph16 = "size-4 text-[16px]";

const SIZES = ["xs", "sm", "md", "lg"] as const;

const box = (size: ControlSize) => {
  const { height, px, gap, text } = CONTROL_BOX[size];
  return [height, px, gap, text].join(" ");
};

export const SELECT = {
  root: recipe({
    base: "relative inline-flex w-full flex-col gap-1.5",
  }),
  trigger: recipe({
    base: [
      "ui-fade glass-control liquid-touch liquid-field group relative flex w-full items-center justify-between bg-fill text-left text-content",
      "hover:bg-fill-hover aria-expanded:bg-fill-hover",
      "disabled:cursor-not-allowed disabled:opacity-50",
      "",
    ],
    variants: {
      size: {
        xs: box("xs"),
        sm: box("sm"),
        md: box("md"),
        lg: box("lg"),
      },
      shape: { card: "", pill: "rounded-full" },
    },
    compoundVariants: SIZES.map((size) => ({
      shape: "card" as const,
      size,
      class: CONTROL_BOX[size].radius,
    })),
    defaultVariants: { shape: "card", size: "md" },
  }),
  value: recipe({
    base: "flex min-w-0 items-center gap-2 truncate",
  }),
  label: recipe({ base: "truncate" }),
  placeholder: recipe({
    base: "truncate text-content-tertiary",
  }),
  chevron: recipe({
    base: [
      "shrink-0 text-content-tertiary group-aria-expanded:text-content",
      glyph16,
      "",
    ],
  }),
  positioner: recipe({
    base: [
      // eslint-disable-next-line no-restricted-syntax -- Z_INDEX.SELECT
      "z-150",
    ],
  }),
  menu: recipe({
    base: ["ui-motion ui-pop overflow-hidden [--glass-bezel:16]", SHELL],
    variants: {
      size: { xs: "", sm: "", md: "", lg: "" },
      shape: { card: "rounded-card", pill: "" },
    },
    compoundVariants: [
      { shape: "pill", size: "xs", class: "rounded-card" },
      { shape: "pill", size: "lg", class: "rounded-panel" },
      { shape: "pill", size: "sm", class: "rounded-card" },
      { shape: "pill", size: "md", class: "rounded-panel" },
    ],
    defaultVariants: { shape: "card", size: "md" },
  }),
  option: recipe({
    base: [
      "relative isolate flex cursor-pointer items-center justify-between gap-2.5 text-content-secondary select-none",
      "data-highlighted:text-content data-selected:text-content data-disabled:cursor-not-allowed data-disabled:opacity-50",
    ],
    variants: {
      size: {
        xs: "py-1 pr-2 pl-7 text-caption",
        sm: "py-1.5 pr-2.5 pl-7.5 text-footnote",
        md: "py-2 pr-3 pl-8 text-body",
        lg: "py-2.5 pr-3.5 pl-9 text-callout",
      },
      shape: { card: "", pill: "" },
    },
    compoundVariants: [
      { shape: "card", size: "xs", class: "rounded-thumb" },
      { shape: "card", size: "lg", class: "rounded-inset" },
      { shape: "pill", size: "xs", class: "rounded-full" },
      { shape: "pill", size: "lg", class: "rounded-full" },
      { shape: "card", size: "sm", class: "rounded-tile" },
      { shape: "card", size: "md", class: "rounded-inset" },
      { shape: "pill", size: "sm", class: "rounded-full" },
      { shape: "pill", size: "md", class: "rounded-full" },
    ],
    defaultVariants: { shape: "card", size: "md" },
  }),
  optionBody: recipe({
    base: "relative z-10 flex min-w-0 items-center gap-2.5",
  }),
  text: recipe({ base: "flex min-w-0 flex-col" }),
  description: recipe({
    base: "truncate text-footnote text-content-tertiary",
  }),
  icon: recipe({
    base: ["ui-glyph shrink-0 text-content-secondary", glyph16],
  }),
  check: recipe({
    base: [
      "absolute top-1/2 left-2 z-10 shrink-0 -translate-y-1/2 text-content",
      glyph16,
    ],
  }),
  empty: recipe({
    base: "px-3 py-2 text-center text-footnote text-content-tertiary",
  }),
} as const;

const SHEET_RADIUS = {
  card: {
    xs: "rounded-thumb",
    sm: "rounded-tile",
    md: "rounded-inset",
    lg: "rounded-inset",
  },
  pill: {
    xs: "rounded-full",
    sm: "rounded-full",
    md: "rounded-full",
    lg: "rounded-full",
  },
} as const;

const CHEVRON = "solar:chevrons-up-down-bold";
const SELECTED = "solar:check-bold";
const PLACEHOLDER = "Select an option...";
const EMPTY = "No options available";

interface SelectOption<T extends string = string> {
  description?: ReactNode;
  disabled?: boolean;
  icon?: string;
  label: ReactNode;
  text?: string;
  value: T;
}

type SelectVariants = RecipeProps<typeof SELECT.trigger> &
  RecipeProps<typeof SELECT.menu> &
  RecipeProps<typeof SELECT.option>;

interface SelectProps<T extends string = string> extends SelectVariants {
  ariaLabel?: string;
  className?: string;
  classNames?: Partial<Record<keyof typeof SELECT | "content", string>>;
  collisionPadding?: number;
  defaultValue?: T;
  disabled?: boolean;
  empty?: ReactNode;
  name?: string;
  onChange?: (value: T, option: SelectOption<T>) => void;
  options: readonly SelectOption<T>[];
  placeholder?: ReactNode;
  value?: T;
}

export function Select<T extends string = string>({
  ariaLabel,
  className,
  classNames = {},
  collisionPadding = 12,
  defaultValue,
  disabled,
  empty,
  name,
  onChange,
  options,
  placeholder,
  shape,
  size,
  value,
}: SelectProps<T>) {
  const [inner, setInner] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const selected = value !== undefined ? value : inner;
  const selectedOption =
    options.find((option) => option.value === selected) ?? null;

  useScrollLock(open);

  const change = (next: T) => {
    const option = options.find((item) => item.value === next);
    if (!option || option.disabled) return;
    setInner(option.value);
    onChange?.(option.value, option);
  };

  return (
    <div className={SELECT.root({ className: [classNames.root, className] })}>
      <Base.Root
        disabled={disabled}
        modal={false}
        name={name}
        onOpenChange={setOpen}
        onValueChange={(next) => change(next as T)}
        open={open}
        value={selected ?? null}
      >
        <Base.Trigger
          aria-label={ariaLabel}
          className={SELECT.trigger({
            shape,
            size,
            className: classNames.trigger,
          })}
        >
          <span className={SELECT.value({ className: classNames.value })}>
            {selectedOption?.icon ? (
              <Icon
                className={SELECT.icon({ className: classNames.icon })}
                icon={selectedOption.icon}
              />
            ) : null}
            {selectedOption ? (
              <span className={SELECT.label({ className: classNames.label })}>
                {selectedOption.label}
              </span>
            ) : (
              <span
                className={SELECT.placeholder({
                  className: classNames.placeholder,
                })}
              >
                {placeholder ?? PLACEHOLDER}
              </span>
            )}
          </span>
          <Icon
            className={SELECT.chevron({ className: classNames.chevron })}
            icon={CHEVRON}
          />
        </Base.Trigger>
        <Base.Portal>
          <Base.Positioner
            alignItemWithTrigger={false}
            aria-label={ariaLabel ?? "Options"}
            aria-modal="true"
            className={SELECT.positioner({ className: classNames.positioner })}
            collisionPadding={collisionPadding}
            role="dialog"
            sideOffset={6}
          >
            <Base.Popup
              className={SELECT.menu({
                shape,
                size,
                className: classNames.menu,
              })}
              data-cinematic=""
            >
              <Base.List
                className={cn(
                  "relative isolate max-h-menu w-(--anchor-width) overflow-y-auto overscroll-contain",
                  size === "xs" || size === "sm" ? "p-1" : "p-1.5",
                  classNames.content,
                )}
              >
                <FollowSheet
                  className={cn(
                    "bg-fill-hover",
                    SHEET_RADIUS[shape ?? "card"][size ?? "md"],
                  )}
                />
                {options.length === 0 ? (
                  <div
                    className={SELECT.empty({ className: classNames.empty })}
                  >
                    {empty ?? EMPTY}
                  </div>
                ) : (
                  options.map((option) => (
                    <Base.Item
                      className={SELECT.option({
                        shape,
                        size,
                        className: classNames.option,
                      })}
                      disabled={option.disabled}
                      key={option.value}
                      label={
                        option.text ??
                        (typeof option.label === "string"
                          ? option.label
                          : undefined)
                      }
                      value={option.value}
                    >
                      {option.value === selected ? (
                        <Icon
                          className={SELECT.check({
                            className: classNames.check,
                          })}
                          icon={SELECTED}
                        />
                      ) : null}
                      <span
                        className={SELECT.optionBody({
                          className: classNames.optionBody,
                        })}
                      >
                        {option.icon ? (
                          <Icon
                            className={SELECT.icon({
                              className: classNames.icon,
                            })}
                            icon={option.icon}
                          />
                        ) : null}
                        <span
                          className={SELECT.text({
                            className: classNames.text,
                          })}
                        >
                          <span
                            className={SELECT.label({
                              className: classNames.label,
                            })}
                          >
                            {option.label}
                          </span>
                          {option.description ? (
                            <span
                              className={SELECT.description({
                                className: classNames.description,
                              })}
                            >
                              {option.description}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </Base.Item>
                  ))
                )}
              </Base.List>
            </Base.Popup>
          </Base.Positioner>
        </Base.Portal>
      </Base.Root>
    </div>
  );
}
