import type { JSX } from "react";
import { SeriesLibraryView } from "@/social/account/series-library";
import type { SearchParams } from "@/lib/http";

export default async function AccountSeriesPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<SearchParams>;
}): Promise<JSX.Element | null> {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  return <SeriesLibraryView query={query} username={username} />;
}
