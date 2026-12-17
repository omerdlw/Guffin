"use client";

import type { ComponentProps, JSX } from "react";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { listPreviewSurface } from "@/social/surfaces";
import type { ListPreviewData } from "./model";
import { useSurfacePreload } from "@/design/dock/define";
import { Button } from "@/design/primitives/button";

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
