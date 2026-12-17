import "server-only";
import { getTitleVideos } from "@/server/tmdb/client";
import type { HomeTitle, Trailer } from "./model";

const TRAILER_LIMIT = 12;

const RECENT_DAYS = 270;

const RECENT_MIN = 4;

const KINDS = ["Trailer", "Teaser"] as const;

const stamp = (value: string | null) => (value ? Date.parse(value) : 0);

/** The newest official trailer of each title, newest first. */
export async function getTrailers(
  titles: readonly HomeTitle[],
  limit = TRAILER_LIMIT,
): Promise<Trailer[]> {
  const unique = titles.filter(
    (title, index) =>
      title.backdropPath &&
      titles.findIndex(
        (other) => other.media === title.media && other.id === title.id,
      ) === index,
  );
  const found = await Promise.all(
    unique.map(async (title): Promise<Trailer | null> => {
      const outcome = await getTitleVideos(title.media, title.id);
      if (!outcome.success) return null;
      const clips = outcome.data.filter((clip) => clip.site === "YouTube");
      for (const kind of KINDS) {
        const best = clips
          .filter((clip) => clip.type === kind)
          .sort(
            (a, b) =>
              Number(b.official) - Number(a.official) ||
              stamp(b.publishedAt) - stamp(a.publishedAt),
          )[0];
        if (best) {
          return {
            ...title,
            name: best.name,
            publishedAt: best.publishedAt,
            videoKey: best.key,
          };
        }
      }
      return null;
    }),
  );
  const trailers = found
    .filter((trailer): trailer is Trailer => trailer !== null)
    .sort((a, b) => stamp(b.publishedAt) - stamp(a.publishedAt));
  const cutoff = Date.now() - RECENT_DAYS * 86_400_000;
  const recent = trailers.filter(
    (trailer) => stamp(trailer.publishedAt) >= cutoff,
  );
  return (recent.length >= RECENT_MIN ? recent : trailers).slice(0, limit);
}
