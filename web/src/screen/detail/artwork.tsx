"use client";

import { useMemo, useState } from "react";
import {
  type ContextMenuContextValue,
  useContextMenu,
} from "@omerdlw/base-framework/context-menu";
import { isTmdbImagePath } from "@/lib/tmdb";
import { useStore } from "@/lib/use-store";
import {
  backdropEntries,
  backdropKey,
  type BackdropKind,
  clearBackdrop,
  resolveBackdrop,
  setBackdrop,
} from "@/lib/backdrop-store";

interface BackdropContextMenuOptions {
  fallback: string | null;
  id: number;
  kind: BackdropKind;
}

const TARGET_SELECTOR = "[data-backdrop-path]";

export function usePinnedBackdrop(
  kind: BackdropKind,
  id: number,
  fallback: string | null,
): string | null {
  const key = backdropKey(kind, id);
  const [pinned, setPinned] = useState({ fallback, key });
  if (pinned.key !== key) {
    setPinned({ fallback, key });
    return fallback;
  }
  return pinned.fallback;
}

export function useBackdropPath(
  kind: BackdropKind,
  id: number,
  fallback: string | null,
): string | null {
  const initial = usePinnedBackdrop(kind, id, fallback);
  const chosen = useStore(
    backdropEntries,
    (entries) => entries[backdropKey(kind, id)]?.backdrop ?? null,
  );
  return chosen ?? initial;
}

export function useBackdropContextMenu({
  fallback,
  id,
  kind,
}: BackdropContextMenuOptions): void {
  const config = useMemo(
    () => ({
      id: `backdrop:${kind}:${id}`,
      items: ({ payload }: ContextMenuContextValue) => {
        if (typeof payload !== "string") return [];
        const entries = backdropEntries.get();
        const showing = resolveBackdrop(entries, kind, id, fallback);

        return [
          {
            hidden: payload === showing,
            icon: "solar:gallery-edit-bold",
            key: "set-backdrop",
            label: "Set as background",
            onSelect: () => setBackdrop(kind, id, payload),
          },
          {
            hidden: entries[backdropKey(kind, id)] === undefined,
            icon: "solar:restart-bold",
            key: "restore-backdrop",
            label: "Restore default background",
            onSelect: () => clearBackdrop(kind, id),
          },
        ];
      },
      priority: 10,
      resolvePayload: (event: MouseEvent): string | null => {
        const element = (event.target as Element | null)?.closest<HTMLElement>(
          TARGET_SELECTOR,
        );
        const path = element?.dataset.backdropPath;
        return isTmdbImagePath(path) ? path : null;
      },
      target: TARGET_SELECTOR,
    }),
    [fallback, id, kind],
  );

  useContextMenu(config);
}
