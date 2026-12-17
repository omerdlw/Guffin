"use client";

import type { ComponentProps, JSX, ReactNode } from "react";
import { Autocomplete as Base } from "@base-ui/react/autocomplete";

export function Combobox({
  children,
  items,
  onHighlight,
  onValueChange,
  value,
}: {
  children: ReactNode;
  items: readonly string[];
  onHighlight: (index: number, byKeyboard: boolean) => void;
  onValueChange: (value: string) => void;
  value: string;
}): JSX.Element {
  return (
    <Base.Root
      inline
      items={items}
      mode="none"
      onItemHighlighted={(item, details) =>
        onHighlight(
          item === undefined ? -1 : items.indexOf(item),
          details.reason === "keyboard",
        )
      }
      onValueChange={(next, details) => {
        if (details.reason !== "item-press") onValueChange(next);
      }}
      open
      value={value}
    >
      {children}
    </Base.Root>
  );
}

export const ComboboxInput = Base.Input;
export const ComboboxList = Base.List;

export function ComboboxItem(
  props: Omit<ComponentProps<typeof Base.Item>, "render">,
): JSX.Element {
  return <Base.Item {...props} render={<li />} />;
}
