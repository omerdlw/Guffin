"use client";

import {
  defineSurface as defineDockSurface,
  type DockActions,
  type DockComponent,
  type DockIconSource,
  preloadOnIntent,
  type SurfaceBuilderDefinition,
  type SurfaceDescriptor,
  type SurfaceHandle,
  type SurfaceResult,
} from "@omerdlw/base-framework/dock";
import { useEffect, useState } from "react";

type FromProps<P, T> = T | ((props: P) => T);

type SurfaceDefinition<P extends object> = Omit<
  SurfaceBuilderDefinition,
  "description" | "icon" | "title"
> & {
  description?: FromProps<P, string | null>;
  icon?: FromProps<P, DockIconSource>;
  title?: FromProps<P, string | null>;
};

type Args<P extends object> = object extends P
  ? [props?: P, overrides?: Partial<SurfaceDescriptor>]
  : [props: P, overrides?: Partial<SurfaceDescriptor>];

interface Surface<P extends object> {
  (...args: Args<P>): SurfaceDescriptor;
  open(
    openSurface: DockActions["openSurface"],
    ...args: Args<P>
  ): Promise<SurfaceResult>;
  use(): SurfaceHandle;
  readonly component: DockComponent | null;
  readonly config: { component?: unknown };
}

export function defineSurface<P extends object = Record<never, never>>(
  definition: SurfaceDefinition<P>,
): Surface<P> {
  return defineDockSurface({
    ...(definition as SurfaceBuilderDefinition),
    allowSwipeDismiss: false,
  }) as unknown as Surface<P>;
}

function whenIdle(run: () => void): () => void {
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(run, { timeout: 1000 });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(run, 200);
  return () => clearTimeout(id);
}

export function useAheadOfOpen(): boolean {
  const [ahead, setAhead] = useState(false);
  useEffect(() => {
    if (ahead) return;
    let cancelIdle: (() => void) | null = null;
    const stop = preloadOnIntent(
      [
        {
          preload: async () => {
            cancelIdle = whenIdle(() => setAhead(true));
          },
        },
      ],
      window,
    );
    return () => {
      stop();
      cancelIdle?.();
    };
  }, [ahead]);
  return ahead;
}
