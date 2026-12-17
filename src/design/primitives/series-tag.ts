import { useState } from "react";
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
    void tag.then((value) => {
      if (value === null) tags.delete(id);
    });
  }
  return tag;
}

export function useSeriesTag(href: string | undefined) {
  const id = href?.match(SERIES_PAGE)?.[1];
  const [found, setFound] = useState<{ id: string; tag: string } | null>(null);
  const load = () => {
    if (!id) return;
    void readTag(id).then((tag) => {
      if (tag) setFound({ id, tag });
    });
  };
  return id ? { load, tag: found?.id === id ? found.tag : null } : null;
}
