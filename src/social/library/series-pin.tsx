"use client";

import { type JSX, useState } from "react";
import { cn } from "@/design/tokens";
import { setSeriesFavoriteAction } from "@/social/account/actions";
import { useConfirmedAction } from "@/social/confirm";
import { Icon } from "@/design/primitives/icon";
import { Toggle } from "@/design/primitives/toggle";
import { Tooltip } from "@/design/primitives/tooltip";

export function SeriesPin({
  pinned,
  title,
  tmdbId,
}: {
  pinned: boolean;
  title: string;
  tmdbId: number;
}): JSX.Element {
  const [on, setOn] = useState(pinned);
  const { busy, run } = useConfirmedAction({
    fallback: "Couldn't update your favorites. Please try again",
    name: "Series pin",
  });
  const next = !on;

  return (
    <span className="absolute top-2 right-2 z-10">
      <Tooltip text={on ? "Unpin favorite" : "Pin to favorites"}>
        <Toggle
          aria-busy={busy || undefined}
          aria-label={on ? `Unpin ${title}` : `Pin ${title} to favorites`}
          className={cn(on && "text-rated")}
          disabled={busy}
          intent="neutral"
          onClick={() =>
            run(async () => {
              const result = await setSeriesFavoriteAction(tmdbId, next);
              if (result.success) setOn(next);
              return result;
            })
          }
          pressed={on}
          size="sm"
        >
          <Icon icon={on ? "solar:star-bold" : "solar:star-linear"} size={15} />
        </Toggle>
      </Tooltip>
    </span>
  );
}
