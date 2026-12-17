"use client";

import {
  type JSX,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { useLoadingRegistration } from "@omerdlw/base-framework/loading";
import { report } from "@omerdlw/base-framework/utils";
import { ghost } from "@/app/_route/handoff";
import { Button } from "@/design/primitives/button";

export function RouteError({
  error,
  message,
  reset,
  title,
}: {
  error: Error & { digest?: string };
  message: string;
  reset: () => void;
  title: string;
}): JSX.Element {
  useEffect(() => {
    report(title, error);
  }, [error, title]);

  return (
    <main
      id="main"
      className="ui-scene flex min-h-screen flex-col items-center justify-center p-6 text-center"
    >
      <h2 className="text-heading text-content">{title}</h2>
      <p className="mt-2 text-body text-content-tertiary">{message}</p>
      <div className="mt-6 flex items-center gap-3">
        <Button intent="primary" onClick={reset} shape="pill">
          Try again
        </Button>
        <Button href="/" intent="neutral" shape="pill">
          Home
        </Button>
      </div>
    </main>
  );
}

const DOCK_LOADING = { isLoading: true, showOverlay: false } as const;

export function RouteLoading({
  children,
}: {
  children: ReactNode;
}): JSX.Element {
  useLoadingRegistration(DOCK_LOADING);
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
