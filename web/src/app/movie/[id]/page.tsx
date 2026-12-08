import type { JSX } from "react";
import { notFound } from "next/navigation";
import { MoviePageContent } from "@/screen/movie/view";
import { movieTitleWithYear, parseMovieId } from "@/screen/movie/model";
import { tmdbImageUrl } from "@/lib/tmdb";
import { getMovieDetails } from "@/server/tmdb/client";
import { entityMetadata, SITE } from "@/lib/site";

interface MoviePageProps {
  params: Promise<{ id: string }>;
}

export const generateMetadata = entityMetadata({
  label: "Movie",
  parse: parseMovieId,
  read: (id) => getMovieDetails(id),
  share: (movie) => ({
    description: movie.overview ?? `${movie.title} on ${SITE.name}`,
    image: tmdbImageUrl("poster", movie.posterPath, "w500"),
    title: movieTitleWithYear(movie),
    type: "video.movie",
  }),
});

export default async function MoviePage({
  params,
}: MoviePageProps): Promise<JSX.Element> {
  const id = parseMovieId((await params).id);
  if (id === null) notFound();
  return <MoviePageContent id={id} />;
}
