import type { JSX } from "react";
import { LibraryView } from "@/social/library/view";
import { readMedia } from "@/social/library/model";
import { SeriesShelfView } from "@/social/library/series";
import type { SearchParams } from "@/lib/http";

export default async function AccountLikesPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<SearchParams>;
}): Promise<JSX.Element | null> {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  if (readMedia(query) === "series")
    return <SeriesShelfView kind="likes" query={query} username={username} />;
  return <LibraryView kind="likes" query={query} username={username} />;
}
