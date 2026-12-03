import type { JSX } from "react";
import { notFound } from "next/navigation";
import { MoviePageContent } from "@/features/movie/components/movie-view";
import { movieTitleWithYear, parseMovieId } from "@/features/movie/model";
import { tmdbImageUrl } from "@/infrastructure/tmdb/model";
import { getMovieDetails } from "@/infrastructure/tmdb/server";
import { entityMetadata, SITE } from "@/shared/site";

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
