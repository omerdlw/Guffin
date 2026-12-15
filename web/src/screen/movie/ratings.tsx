import "server-only";
import { type JSX, Suspense } from "react";
import { MOVIE_HERO } from "@/design/tokens";
import { Figure } from "@/motion/choreography/stage";
import { DetailPart } from "@/screen/detail/theme";
import {
  type OutsideRating,
  type RatedKind,
  type TomatoTier,
} from "@/lib/mdblist";
import { getOutsideRatings } from "@/server/mdblist";
import { Icon, LOGO } from "@/design/primitives/icon";
import { Image } from "@/design/primitives/image";

interface Mark {
  src: string;
  width: number;
  height: number;
  className: string;
}

interface Source {
  label: string;
  mark?: Mark;
}

const round = (src: string): Mark => ({
  className: MOVIE_HERO.scoreMarkRound,
  height: 24,
  src,
  width: 24,
});

const TOMATO: Record<TomatoTier, Mark> = {
  certified: {
    className: MOVIE_HERO.scoreMarkCertified,
    height: 28,
    src: "/brands/tomatoes-certified.svg",
    width: 28,
  },
  fresh: round("/brands/tomatoes-fresh.svg"),
  rotten: round("/brands/tomatoes-rotten.svg"),
};

const TMDB: Source = {
  label: "TMDB",
  mark: {
    className: MOVIE_HERO.scoreMarkWord,
    height: 12,
    src: "/brands/tmdb.svg",
    width: 92,
  },
};

function outsideSource(rating: OutsideRating): Source {
  switch (rating.source) {
    case "imdb":
      return {
        label: "IMDb",
        mark: {
          className: MOVIE_HERO.scoreMarkBadge,
          height: 20,
          src: "/brands/imdb.svg",
          width: 40,
        },
      };
    case "tomatoes": {
      const tier = (rating.tier as TomatoTier | undefined) ?? "fresh";
      return {
        label:
          tier === "certified"
            ? "Rotten Tomatoes, Certified Fresh"
            : `Rotten Tomatoes, ${tier === "fresh" ? "Fresh" : "Rotten"}`,
        mark: TOMATO[tier],
      };
    }
    case "metacritic":
      return {
        label: "Metacritic",
        mark: round("/brands/metacritic.svg"),
      };
    case "letterboxd":
      return {
        label: "Letterboxd",
        mark: {
          className: MOVIE_HERO.scoreMarkDots,
          height: 14,
          src: "/brands/letterboxd.svg",
          width: 38,
        },
      };
    case "trakt":
      return { label: "Trakt", mark: round("/brands/trakt.svg") };
  }
}

function Score({
  index,
  source,
  value,
}: {
  index: number;
  source: Source;
  value: string;
}): JSX.Element {
  return (
    <DetailPart as="li" className={MOVIE_HERO.score} index={index} name="score">
      <span className={MOVIE_HERO.scoreSource} title={source.label}>
        {source.mark ? (
          <Image
            alt={source.label}
            className={source.mark.className}
            fit="contain"
            height={source.mark.height}
            layout="intrinsic"
            src={source.mark.src}
            width={source.mark.width}
          />
        ) : (
          <>
            <Icon className={MOVIE_HERO.scoreMarkGuffin} svg={LOGO} />
            <span className="sr-only">{source.label}</span>
          </>
        )}
      </span>
      <Figure className={MOVIE_HERO.scoreFigure} text={value} />
    </DetailPart>
  );
}

async function RatingsList({
  guffin,
  kind = "movie",
  movieId,
  releaseDate,
  tmdb,
}: RatingsProps): Promise<JSX.Element> {
  const outside = await getOutsideRatings(movieId, releaseDate, kind);
  const own =
    guffin?.average && guffin.rated > 0 ? guffin.average.toFixed(1) : null;
  const tmdbScore =
    tmdb.average && (tmdb.votes ?? 0) > 0 ? tmdb.average.toFixed(1) : null;
  const scores: { key: string; source: Source; value: string }[] = [
    ...(own
      ? [{ key: "guffin", source: { label: "Guffin" }, value: own }]
      : []),
    ...outside.map((rating) => ({
      key: rating.source,
      source: outsideSource(rating),
      value: rating.value,
    })),
    ...(tmdbScore ? [{ key: "tmdb", source: TMDB, value: tmdbScore }] : []),
  ];

  return (
    <ul aria-label="Ratings" className={MOVIE_HERO.scores}>
      {scores.map((score, index) => (
        <Score
          index={index}
          key={score.key}
          source={score.source}
          value={score.value}
        />
      ))}
    </ul>
  );
}

interface RatingsProps {
  guffin: { average: number | null; rated: number } | null;
  kind?: RatedKind;
  movieId: number;
  releaseDate: string | null;
  tmdb: { average: number | null; votes: number | null };
}

export function MovieRatings(props: RatingsProps): JSX.Element {
  return (
    <Suspense
      fallback={<div aria-hidden="true" className={MOVIE_HERO.scoresGhost} />}
    >
      <RatingsList {...props} />
    </Suspense>
  );
}
