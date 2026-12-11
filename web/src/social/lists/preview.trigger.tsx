"use client";

import type { ComponentProps, JSX } from "react";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { useSurfacePreload, Button } from "@/design";
import { listPreviewSurface } from "@/social/surfaces";
import type { ListPreviewData } from "./model";

export function ListPreviewTrigger({
  data,
  ...props
}: Omit<ComponentProps<"button">, "onClick" | "type"> & {
  data: ListPreviewData;
}): JSX.Element {
  const { openSurface } = useDockActions();
  useSurfacePreload(listPreviewSurface);
  return (
    <Button
      {...props}
      onClick={() => void listPreviewSurface.open(openSurface, { data })}
    />
  );
}
