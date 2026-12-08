import type { JSX } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { MoviePageContent } from "@/screen/movie/view";
import { movieTitleWithYear, parseMovieId } from "@/screen/movie/model";
import { isMovieReviewSort } from "@/social/reviews/model";
import { tmdbImageUrl } from "@/lib/tmdb";
import { getMovieDetails } from "@/server/tmdb/client";
import { readParam, type SearchParams } from "@/lib/http";
import { entityMetadata, reviewHref, SITE } from "@/lib/site";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}

export const generateMetadata = entityMetadata({
  label: "Reviews",
  parse: parseMovieId,
  read: (id) => getMovieDetails(id),
  share: (movie) => ({
    description: `What members of ${SITE.name} wrote about ${movie.title}`,
    image: tmdbImageUrl("poster", movie.posterPath, "w500"),
    title: `Reviews of ${movieTitleWithYear(movie)}`,
    type: "video.movie",
  }),
});

export default async function MovieReviewsPage({
  params,
  searchParams,
}: Props): Promise<JSX.Element> {
  const [{ id: rawId }, query] = await Promise.all([params, searchParams]);
  const id = parseMovieId(rawId);
  if (id === null) notFound();
  const reviewer = readParam(query, "user");
  if (reviewer) permanentRedirect(reviewHref(id, reviewer));
  const sort = readParam(query, "sort");
  return (
    <MoviePageContent
      id={id}
      reviews={{ sort: isMovieReviewSort(sort) ? sort : "newest" }}
    />
  );
}
