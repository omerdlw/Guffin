import "server-only";
import type { JSX } from "react";
import { unstable_rethrow } from "next/navigation";
import { ImageResponse } from "next/og";
import { SHARE_CARD } from "@/design/tokens";
import { getFilmStats } from "@/screen/movie/queries";
import { getDirectors, parseMovieId } from "@/screen/movie/model";
import { parseSeriesId } from "@/screen/series/model";
import { getMovieDetails, getSeriesDetails } from "@/server/tmdb/client";
import { tmdbImageUrl } from "@/lib/tmdb";
import { formatRuntime, formatWhole, pluralize } from "@/lib/format";
import { SITE } from "@/lib/site";

/** The size every social network crops a link preview to. */
export const SHARE_IMAGE_SIZE = Object.freeze({ height: 630, width: 1200 });

export const SHARE_IMAGE_TYPE = "image/png";

const TITLE_LIMIT = 70;

const TAGLINE_LIMIT = 110;

/** Guffin's own average shows once this many members have rated a film. */
const RATINGS_SHOWN_FROM = 3;

const POSTER = { height: 450, width: 300 };

/** Drawn as a shape: the bundled share font has no star glyph. */
const STAR_PATH =
  "M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95z";

interface ShareCard {
  backdrop: string | null;
  facts: string[];
  kind: string;
  line: string | null;
  poster: string | null;
  rating: string | null;
  tagline: string | null;
  title: string;
}

interface ShareImageProps {
  params: Promise<{ id: string }>;
}

function clip(text: string | null | undefined, limit: number): string | null {
  const value = text?.trim();
  if (!value) return null;
  return value.length <= limit
    ? value
    : `${value.slice(0, limit - 1).trimEnd()}…`;
}

function Card({ card }: { card: ShareCard | null }): JSX.Element {
  const title = card?.title ?? SITE.name;
  return (
    <div
      style={{
        background: SHARE_CARD.ground,
        color: SHARE_CARD.ink,
        display: "flex",
        height: "100%",
        position: "relative",
        width: "100%",
      }}
    >
      {card?.backdrop ? (
        <img
          alt=""
          height={SHARE_IMAGE_SIZE.height}
          src={card.backdrop}
          style={{ objectFit: "cover", position: "absolute", inset: 0 }}
          width={SHARE_IMAGE_SIZE.width}
        />
      ) : null}
      <div
        style={{
          backgroundImage: SHARE_CARD.scrim,
          display: "flex",
          inset: 0,
          position: "absolute",
        }}
      />
      <div
        style={{
          alignItems: "center",
          display: "flex",
          gap: 56,
          height: "100%",
          padding: "0 72px",
          position: "relative",
          width: "100%",
        }}
      >
        {card?.poster ? (
            <img
            alt=""
            height={POSTER.height}
            src={card.poster}
            style={{
              border: `1px solid ${SHARE_CARD.line}`,
              borderRadius: 18,
              objectFit: "cover",
            }}
            width={POSTER.width}
          />
        ) : null}
        <div
          style={{
            display: "flex",
            flex: 1,
            flexDirection: "column",
            gap: 18,
            minWidth: 0,
          }}
        >
          <div
            style={{
              color: SHARE_CARD.faint,
              display: "flex",
              fontSize: 24,
              letterSpacing: 6,
              textTransform: "uppercase",
            }}
          >
            {card ? `${SITE.name} · ${card.kind}` : SITE.description}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: title.length > 34 ? 60 : 76,
              fontWeight: 700,
              lineHeight: 1.05,
            }}
          >
            {title}
          </div>
          {card && card.facts.length > 0 ? (
            <div
              style={{ color: SHARE_CARD.muted, display: "flex", fontSize: 30 }}
            >
              {card.facts.join("  ·  ")}
            </div>
          ) : null}
          {card?.line ? (
            <div
              style={{ color: SHARE_CARD.muted, display: "flex", fontSize: 28 }}
            >
              {card.line}
            </div>
          ) : null}
          {card?.tagline ? (
            <div
              style={{
                color: SHARE_CARD.faint,
                display: "flex",
                fontSize: 28,
                fontStyle: "italic",
              }}
            >
              {card.tagline}
            </div>
          ) : null}
          {card?.rating ? (
            <div
              style={{
                alignItems: "center",
                alignSelf: "flex-start",
                background: SHARE_CARD.plate,
                border: `1px solid ${SHARE_CARD.line}`,
                borderRadius: 999,
                display: "flex",
                fontSize: 28,
                gap: 12,
                marginTop: 8,
                padding: "10px 22px",
              }}
            >
              <svg height="26" viewBox="0 0 24 24" width="26">
                <path d={STAR_PATH} fill={SHARE_CARD.star} />
              </svg>
              <span>{card.rating}</span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function render(card: ShareCard | null): ImageResponse {
  return new ImageResponse(<Card card={card} />, {
    ...SHARE_IMAGE_SIZE,
    headers: { "cache-control": "public, max-age=86400, s-maxage=604800" },
  });
}

async function movieCard(raw: string): Promise<ShareCard | null> {
  const id = parseMovieId(raw);
  if (id === null) return null;
  const result = await getMovieDetails(id);
  if (!result.success) return null;
  const movie = result.data;
  const stats = await getFilmStats(id);
  const directors = getDirectors(movie).map((person) => person.name);
  const rated = stats?.rated ?? 0;
  return {
    backdrop: tmdbImageUrl("backdrop", movie.backdropPath, "w1280"),
    facts: [
      movie.releaseYear ? String(movie.releaseYear) : null,
      movie.genres
        .slice(0, 2)
        .map((genre) => genre.name)
        .join(", ") || null,
      movie.runtimeMinutes ? formatRuntime(movie.runtimeMinutes) : null,
    ].filter((fact): fact is string => Boolean(fact)),
    kind: "Film",
    line: directors.length
      ? `Directed by ${directors.slice(0, 2).join(" & ")}`
      : null,
    poster: tmdbImageUrl("poster", movie.posterPath, "w500"),
    rating:
      stats?.average != null && rated >= RATINGS_SHOWN_FROM
        ? `${stats.average.toFixed(1)} from ${pluralize(rated, "rating")}`
        : stats && stats.watched > 0
          ? `Watched by ${formatWhole(stats.watched)} on ${SITE.name}`
          : null,
    tagline: clip(movie.tagline, TAGLINE_LIMIT),
    title: clip(movie.title, TITLE_LIMIT) ?? movie.title,
  };
}

async function seriesCard(raw: string): Promise<ShareCard | null> {
  const id = parseSeriesId(raw);
  if (id === null) return null;
  const result = await getSeriesDetails(id);
  if (!result.success) return null;
  const series = result.data;
  const years =
    series.firstAirYear && series.lastAirYear && !series.inProduction
      ? series.firstAirYear === series.lastAirYear
        ? String(series.firstAirYear)
        : `${series.firstAirYear}–${series.lastAirYear}`
      : series.firstAirYear
        ? `${series.firstAirYear}–`
        : null;
  const creators = series.creators.map((person) => person.name);
  return {
    backdrop: tmdbImageUrl("backdrop", series.backdropPath, "w1280"),
    facts: [
      years,
      series.genres
        .slice(0, 2)
        .map((genre) => genre.name)
        .join(", ") || null,
      series.seasonCount ? pluralize(series.seasonCount, "season") : null,
    ].filter((fact): fact is string => Boolean(fact)),
    kind: "Series",
    line: creators.length
      ? `Created by ${creators.slice(0, 2).join(" & ")}`
      : null,
    poster: tmdbImageUrl("poster", series.posterPath, "w500"),
    rating: null,
    tagline: clip(series.tagline, TAGLINE_LIMIT),
    title: clip(series.title, TITLE_LIMIT) ?? series.title,
  };
}

async function safely(
  read: () => Promise<ShareCard | null>,
): Promise<ShareCard | null> {
  try {
    return await read();
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

/** The link preview of a film page: backdrop, poster, title and facts. */
export async function movieShareImage({
  params,
}: ShareImageProps): Promise<ImageResponse> {
  const { id } = await params;
  return render(await safely(() => movieCard(id)));
}

/** The link preview of a series page. */
export async function seriesShareImage({
  params,
}: ShareImageProps): Promise<ImageResponse> {
  const { id } = await params;
  return render(await safely(() => seriesCard(id)));
}
