"use client";

import { createContext, type ReactNode, use, useMemo } from "react";
import { Icon } from "@/ui";
import { useAuth } from "@/features/auth/provider";
import { useLoad } from "@/shared/load";
import { getLibraryMarksAction } from "../actions";

const MARKS_BATCH = 100;

interface Seen {
  known: boolean;
  watched: ReadonlySet<number>;
}

const NOTHING: Seen = { known: false, watched: new Set() };

const SeenContext = createContext<Seen>(NOTHING);

export const useSeen = () => use(SeenContext);

function batches(ids: readonly number[]): number[][] {
  const out: number[][] = [];
  for (let at = 0; at < ids.length; at += MARKS_BATCH) {
    out.push(ids.slice(at, at + MARKS_BATCH));
  }
  return out;
}

export function SeenProvider({
  children,
  ids,
}: {
  children: ReactNode;
  ids: readonly number[];
}) {
  const auth = useAuth();
  const account = auth.isAuthenticated ? (auth.user?.id ?? null) : null;
  const marks = useLoad(
    account && ids.length > 0 ? `${account}:${ids.join(",")}` : null,
    async () => {
      const results = await Promise.all(
        batches(ids).map((batch) => getLibraryMarksAction(batch)),
      );
      const failure = results.find((result) => !result.success);
      if (failure) return failure;
      return {
        account,
        success: true as const,
        watched: new Set(
          results.flatMap((result) => (result.success ? result.watched : [])),
        ),
      };
    },
    { fallback: "", name: "Seen marks", stale: true },
  );
  const watched =
    marks.status === "ready" && marks.data.account === account
      ? marks.data.watched
      : null;

  const value = useMemo<Seen>(
    () => (watched ? { known: true, watched } : NOTHING),
    [watched],
  );

  return <SeenContext value={value}>{children}</SeenContext>;
}

export function SeenMark({ id }: { id: number }) {
  const { known, watched } = useSeen();
  if (!known || !watched.has(id)) return null;
  return (
    <span
      aria-label="Seen"
      className="center pointer-events-none absolute top-2 right-2 z-10 size-6 rounded-full bg-watched text-on-accent"
      role="img"
    >
      <Icon icon="solar:eye-bold" size={14} />
    </span>
  );
}
