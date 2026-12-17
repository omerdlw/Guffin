"use client";

import type { ComponentProps, JSX, ReactNode } from "react";
import { Autocomplete as Base } from "@base-ui/react/autocomplete";

/*
 * A search box over results that are always on the page: arrows walk them
 * from the field, Enter takes the lit one. The caller draws everything.
 */
export function Combobox({
  children,
  items,
  onHighlight,
  onValueChange,
  value,
}: {
  children: ReactNode;
  /** One value per result, in order. New values forget the highlight. */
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
        // A taken result is navigated to, never typed into the field.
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
