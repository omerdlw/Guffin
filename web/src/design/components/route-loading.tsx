"use client";

import { type JSX, type ReactNode, useLayoutEffect, useRef } from "react";
import { ghost } from "./loading-ghost";

export function RouteLoading({
  children,
}: {
  children: ReactNode;
}): JSX.Element {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    element.dataset.hydrated = "";
    return () => {
      if (!element.isConnected) return;
      const boxes = Array.from(element.children, (child) =>
        child.getBoundingClientRect(),
      );
      const remove = ghost(element, boxes);
      requestAnimationFrame(() => {
        if (element.isConnected) remove();
      });
    };
  }, []);
  return (
    <div className="contents" data-loading="" ref={root}>
      {children}
    </div>
  );
}
