import type { ReactNode } from "react";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { seriesHref } from "@/lib/site";
import { countLabel, SERIES_FALLBACK_ICON } from "./model";
import { MediaCard } from "@/design/primitives/media-card";

const POSTER_WIDTHS = ["w185", "w342", "w500", "w780", "original"] as const;

export function SeriesPosterLink({
  caption,
  detail = null,
  href,
  onNavigated,
  overlay,
  radius,
  seasons = null,
  series,
  sizes = "110px",
}: {
  caption?: ReactNode;
  detail?: string | null;
  href?: string;
  onNavigated?: () => void;
  overlay?: ReactNode;
  radius?: number;
  seasons?: number | null;
  series: {
    id: number;
    posterPath: string | null;
    title: string;
    year: number | null;
  };
  sizes?: string;
}) {
  const title = series.year ? `${series.title} (${series.year})` : series.title;
  const note = [detail, seasons ? countLabel(seasons, "season") : null]
    .filter(Boolean)
    .join(" · ");
  const label = note ? `${title}, ${note}` : title;

  return (
    <MediaCard
      caption={caption}
      fallbackIcon={SERIES_FALLBACK_ICON}
      href={href ?? seriesHref(series.id)}
      image={{
        sizes,
        src: tmdbImageUrl("poster", series.posterPath, "original"),
        srcSet:
          tmdbImageSrcSet("poster", series.posterPath, POSTER_WIDTHS) ??
          undefined,
      }}
      label={label}
      onNavigated={onNavigated}
      overlay={overlay}
      radius={radius}
      tooltip={label}
    />
  );
}
