import type { JSX } from "react";
import { ACCOUNT_SHELF_SIZES, RADIUS } from "@/design/tokens";
import { seriesHref } from "@/lib/site";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { ProgressRing } from "@/design/primitives/progress-ring";
import { MediaCard } from "@/design/primitives/media-card";

export interface SeriesProgressItem {
  airedTotal: number;
  posterPath: string | null;
  title: string;
  tmdbId: number;
  watchedCount: number;
}

export function SeriesProgressCard({
  item,
}: {
  item: SeriesProgressItem;
}): JSX.Element {
  const total = Math.max(item.airedTotal, 0);
  const watched = Math.min(item.watchedCount, total);
  const percent = total > 0 ? Math.floor((watched / total) * 100) : 0;
  const label = `${item.title} · ${percent}%`;

  return (
    <MediaCard
      fallbackIcon="solar:tv-bold"
      fallbackIconSize={20}
      href={seriesHref(item.tmdbId)}
      image={{
        sizes: ACCOUNT_SHELF_SIZES,
        src: tmdbImageUrl("poster", item.posterPath, "w342"),
        srcSet:
          tmdbImageSrcSet("poster", item.posterPath, ["w185", "w342"]) ??
          undefined,
      }}
      label={label}
      overlay={
        <span
          aria-label={`${percent}% watched`}
          className="glass-lens pointer-events-none absolute top-2 left-2 flex h-8 items-center gap-1.5 rounded-full pr-2.5 pl-2 text-content"
          data-glass-lazy=""
          role="img"
        >
          <ProgressRing size={18} value={percent} />
          <span className="text-footnote tabular-nums">{percent}%</span>
        </span>
      }
      radius={RADIUS.card}
      tooltip={label}
    />
  );
}
