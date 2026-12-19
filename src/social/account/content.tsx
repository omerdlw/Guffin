"use client";

import { type JSX, type ReactNode, useState } from "react";
import { usePathname } from "next/navigation";
import { cn, FILM_CONTAINER_CLASS } from "@/design/tokens";

export function AccountContent({
  children,
}: {
  children: ReactNode;
}): JSX.Element {
  const pathname = usePathname();
  const [first] = useState(pathname);
  const [moved, setMoved] = useState(false);
  if (!moved && pathname !== first) setMoved(true);

  return (
    <div
      className={cn(FILM_CONTAINER_CLASS, "min-h-screen gap-8 pt-10")}
      data-swap-children={moved ? "" : undefined}
    >
      {children}
    </div>
  );
}
