"use client";

import { type JSX, type ReactNode } from "react";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Tabs } from "@base-ui/react/tabs";
import { Icon } from "@/design/primitives/icon";
import { CONTROL_BOX, type ControlSize } from "@/design/tokens/shape";
import { cn } from "@/design/tokens/recipe";
import { SKELETON } from "@/design/primitives/skeleton";
import { SurfaceToolbar } from "@/design/dock/surface";

interface SegmentedItem<K extends string> {
  count?: number;
  disabled?: boolean;
  icon?: string;
  key: K;
  label: ReactNode;
}

interface SegmentedProps<K extends string> {
  ariaLabel?: string;
  className?: string;
  items: readonly SegmentedItem<K>[];
  /** "view" switches what is shown (tabs); "value" sets a value (radios). */
  kind?: "view" | "value";
  onChange: (key: K) => void;
  size?: ControlSize;
  value: K;
  width?: "fit" | "fill";
}

/*
 * Base UI owns the choice, the keyboard and the ARIA. Tabs slide Base UI's
 * own indicator, which it measures; radios light the chosen segment.
 */
export function Segmented<K extends string>({
  ariaLabel,
  className,
  items,
  kind = "view",
  onChange,
  size = "sm",
  value,
  width = "fit",
}: SegmentedProps<K>) {
  if (items.length === 0) return null;
  const chosenIndex = Math.max(
    0,
    items.findIndex((item) => item.key === value),
  );
  const box = CONTROL_BOX[size];

  const listProps = {
    "aria-label": ariaLabel,
    className: cn(
      "choreo-segmented glass-control liquid-touch relative max-w-full items-stretch gap-0.5 overflow-x-auto rounded-full bg-fill p-0.5 ring-1 ring-border ring-inset scrollbar-none select-none touch-pan-x touch-pan-y",
      box.height,
      width === "fill" ? "flex w-full" : "inline-flex w-fit",
      className,
    ),
  };

  const segment = (item: SegmentedItem<K>, index: number) => ({
    className: cn(
      width === "fill" && "flex-1",
      "ui-fade relative inline-flex min-w-fit cursor-pointer items-center justify-center rounded-full font-medium whitespace-nowrap data-disabled:cursor-not-allowed data-disabled:opacity-50",
      box.gap,
      box.px,
      box.text,
      index === chosenIndex
        ? "font-semibold text-content"
        : "text-content-secondary",
      kind === "value" && "data-checked:bg-accent-fill",
    ),
    "data-cursor": "point",
    disabled: item.disabled,
    value: item.key,
  });

  const content = (item: SegmentedItem<K>, index: number) => (
    <>
      {item.icon ? (
        <Icon
          className="center size-3 text-(length:--text-footnote)"
          icon={item.icon}
          size={12}
        />
      ) : null}
      <span className="grid">
        <span
          aria-hidden="true"
          className="invisible col-start-1 row-start-1 font-semibold"
        >
          {item.label}
        </span>
        <span className="col-start-1 row-start-1">{item.label}</span>
      </span>
      {item.count !== undefined && item.count > 0 ? (
        <span
          className={cn(
            "font-medium tabular-nums",
            index === chosenIndex
              ? "text-content-secondary"
              : "text-content-tertiary",
          )}
        >
          {item.count}
        </span>
      ) : null}
    </>
  );

  const choose = (next: unknown) => {
    if (next !== value) onChange(next as K);
  };
  const current = items[chosenIndex]?.key;

  return kind === "view" ? (
    <Tabs.Root className="contents" onValueChange={choose} value={current}>
      <Tabs.List activateOnFocus {...listProps}>
        <Tabs.Indicator
          className="ui-thumb pointer-events-none absolute top-0.5 bottom-0.5 left-0 w-(--active-tab-width) translate-x-(--active-tab-left) rounded-full bg-accent-fill"
          renderBeforeHydration
        />
        {items.map((item, index) => (
          <Tabs.Tab key={item.key} {...segment(item, index)}>
            {content(item, index)}
          </Tabs.Tab>
        ))}
      </Tabs.List>
    </Tabs.Root>
  ) : (
    <RadioGroup onValueChange={choose} value={current} {...listProps}>
      {items.map((item, index) => (
        <Radio.Root
          key={item.key}
          nativeButton
          render={<button type="button" />}
          {...segment(item, index)}
        >
          {content(item, index)}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}

export function SurfaceSegmented<K extends string>({
  className,
  items,
  stacked,
  trailing,
  ...props
}: Omit<SegmentedProps<K>, "width"> & {
  stacked?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <SurfaceToolbar stacked={stacked}>
      <div className="flex w-full min-w-0 items-center gap-1.5">
        <Segmented
          className={cn("min-w-0 flex-1", className)}
          items={items.map(({ icon: _icon, ...item }) => item)}
          width="fill"
          {...props}
        />
        {trailing ? (
          <div className="flex shrink-0 items-center gap-1.5">{trailing}</div>
        ) : null}
      </div>
    </SurfaceToolbar>
  );
}

export function SegmentedSkeleton({
  chosen = 0,
  className,
  labels,
  size = "sm",
}: {
  chosen?: number;
  className?: string;
  labels: readonly string[];
  size?: "md" | "sm";
}): JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={cn(
        SKELETON.soft,
        "inline-flex w-fit max-w-full shrink-0 items-stretch gap-0.5 rounded-full p-0.5 select-none",
        size === "sm" ? "h-control-sm" : "h-control-md",
        className,
      )}
    >
      {labels.map((label, index) => (
        <span
          className={cn(
            "inline-flex min-w-fit items-center justify-center rounded-full font-semibold whitespace-nowrap text-transparent",
            size === "sm" ? "px-3.5 text-footnote" : "px-4 text-body",
            index === chosen && SKELETON.block,
          )}
          key={label}
        >
          {label}
        </span>
      ))}
    </span>
  );
}
