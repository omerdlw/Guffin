import type { SeriesDetails } from "@/lib/tmdb";

export const SERIES_FALLBACK_ICON = "solar:tv-bold";

const SERIES_CERTIFICATION_REGION = "US";

export function parseSeriesId(raw: string): number | null {
  return /^[1-9]\d{0,9}$/.test(raw) ? Number(raw) : null;
}

export function parseSeasonNumber(raw: string): number | null {
  return /^[1-9]\d{0,2}$/.test(raw) ? Number(raw) : null;
}

export function seriesCertification(
  series: Pick<SeriesDetails, "contentRatings">,
  region: string = SERIES_CERTIFICATION_REGION,
): string | null {
  return (
    series.contentRatings.find((entry) => entry.region === region)?.rating ??
    null
  );
}

export function airSpan(
  series: Pick<
    SeriesDetails,
    "firstAirYear" | "inProduction" | "lastAirYear" | "status"
  >,
): string | null {
  const { firstAirYear, lastAirYear } = series;
  if (!firstAirYear) return null;
  const running = series.inProduction || series.status === "Returning Series";
  if (running) return `${firstAirYear}–`;
  return lastAirYear && lastAirYear !== firstAirYear
    ? `${firstAirYear}–${lastAirYear}`
    : String(firstAirYear);
}

export function countLabel(count: number, one: string): string {
  return `${count} ${count === 1 ? one : `${one}s`}`;
}

export function seriesDescription(
  series: Pick<
    SeriesDetails,
    | "episodeCount"
    | "firstAirYear"
    | "inProduction"
    | "lastAirYear"
    | "seasonCount"
    | "status"
  >,
): string {
  return [
    airSpan(series),
    series.seasonCount > 0 ? countLabel(series.seasonCount, "season") : null,
    series.episodeCount > 0 ? countLabel(series.episodeCount, "episode") : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function seriesStatusFact(
  series: Pick<SeriesDetails, "inProduction" | "status">,
): string | null {
  switch (series.status) {
    case "Returning Series":
      return "Returning";
    case "Canceled":
      return "Canceled";
    case "Ended":
      return "Ended";
    case "Planned":
    case "In Production":
    case "Pilot":
      return series.status;
    default:
      return series.inProduction ? "In production" : null;
  }
}

export interface SeriesArtworkKey {
  id: number;
  kind: "season" | "series";
}

export const seriesArtworkKey = (seriesId: number): SeriesArtworkKey => ({
  id: seriesId,
  kind: "series",
});

export const seasonArtworkKey = (
  seriesId: number,
  seasonNumber: number,
): SeriesArtworkKey => ({ id: seriesId * 1000 + seasonNumber, kind: "season" });
