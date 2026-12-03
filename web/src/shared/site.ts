import type { Metadata } from "next";

export const SITE = Object.freeze({
  name: "Guffin",
  description: "Discover movies, cast and crew.",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://guffin.film").replace(
    /\/+$/,
    "",
  ),
});

const DESCRIPTION_LIMIT = 200;

export function shareMetadata({
  card = "summary_large_image",
  description,
  image,
  title,
  type,
}: {
  card?: "summary" | "summary_large_image";
  description: string;
  image: string | null;
  title: string;
  type?: "profile" | "video.movie";
}): Metadata {
  const text =
    description.length <= DESCRIPTION_LIMIT
      ? description
      : `${description.slice(0, DESCRIPTION_LIMIT - 1).trimEnd()}…`;
  return {
    description: text,
    openGraph: {
      description: text,
      images: image ? [{ url: image }] : [],
      title,
      ...(type && { type }),
    },
    title,
    twitter: {
      card: image ? card : "summary",
      description: text,
      images: image ? [image] : [],
      title,
    },
  };
}

export function movieHref(id: number): string {
  return `/movie/${id}`;
}

export function personHref(id: number): string {
  return `/person/${id}`;
}

export function companyHref(id: number): string {
  return `/company/${id}`;
}

export function movieReviewsHref(
  movieId: number,
  { sort, user }: { sort?: string; user?: string } = {},
): string {
  const query = new URLSearchParams();
  if (sort) query.set("sort", sort);
  if (user) query.set("user", user);
  const search = query.toString();
  return `${movieHref(movieId)}/reviews${search ? `?${search}` : ""}`;
}

export function reviewHref(movieId: number, username: string): string {
  return `${movieHref(movieId)}?review=${encodeURIComponent(username)}`;
}

const REVIEW_PATH = /^\/movie\/(\d+)\/?$/;

export function parseReviewHref(
  href: string | URL,
): { tmdbId: number; username: string } | null {
  const url = new URL(href, SITE.url);
  const username = url.searchParams.get("review");
  const match = REVIEW_PATH.exec(url.pathname);
  if (!username || !match) return null;
  return { tmdbId: Number(match[1]), username };
}

export function accountHref(username: string): string {
  return `/account/${encodeURIComponent(username)}`;
}

export function listHref(username: string, slug: string): string {
  return `${accountHref(username)}/lists/${encodeURIComponent(slug)}`;
}

export const TOP_100_HREF = "/top-100";

type Share = Parameters<typeof shareMetadata>[0];

interface EntityPageProps {
  params: Promise<{ id: string }>;
}

export function entityMetadata<T>({
  label,
  parse,
  read,
  share,
}: {
  label: string;
  parse: (raw: string) => number | null;
  read: (
    id: number,
  ) => Promise<{ data: T; success: true } | { success: false }>;
  share: (entity: T) => Share;
}): (props: EntityPageProps) => Promise<Metadata> {
  return async ({ params }) => {
    const id = parse((await params).id);
    const result = id === null ? null : await read(id);
    if (!result?.success) return { title: `${label} · ${SITE.name}` };
    return shareMetadata(share(result.data));
  };
}
