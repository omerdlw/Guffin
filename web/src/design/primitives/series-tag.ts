import { useCallback, useState } from "react";
import type { SeriesFacts } from "@/lib/tmdb";

const SERIES_PAGE = /^\/series\/(\d+)$/;

const tags = new Map<string, Promise<string | null>>();

function toTag({ seasons, title, year }: SeriesFacts): string {
  const facts = [
    year,
    seasons > 0 ? `${seasons} ${seasons === 1 ? "season" : "seasons"}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return facts ? `${title} (${facts})` : title;
}

function readTag(id: string): Promise<string | null> {
  let tag = tags.get(id);
  if (!tag) {
    tag = fetch(`/api/series/facts?id=${id}`)
      .then(async (response) => {
        if (!response.ok) return null;
        const { facts } = (await response.json()) as {
          facts: SeriesFacts | null;
        };
        return facts ? toTag(facts) : null;
      })
      .catch(() => null);
    tags.set(id, tag);
    // A miss is asked again on the next visit to the card.
    void tag.then((value) => {
      if (value === null) tags.delete(id);
    });
  }
  return tag;
}

/**
 * Name, year and season count for a card that leads to a series, read the
 * first time the card is pointed at. Null for every other card.
 */
export function useSeriesTag(href: string | undefined) {
  const id = href?.match(SERIES_PAGE)?.[1];
  const [found, setFound] = useState<{ id: string; tag: string } | null>(null);
  const load = useCallback(() => {
    if (!id) return;
    void readTag(id).then((tag) => {
      if (tag) setFound({ id, tag });
    });
  }, [id]);
  return id ? { load, tag: found?.id === id ? found.tag : null } : null;
}
