"use client";

import { ImageModal } from "@/screen/detail/image.modal";
import { useModal } from "@omerdlw/base-framework/modal";
import { cn, TONE } from "@/design/tokens";
import { DetailIntermission } from "@/screen/detail/stage";
import { DetailCount } from "@/screen/detail/theme";
import { type MovieDetails, tmdbImageUrl } from "@/lib/tmdb";
import { formatMoney, type MovieArtwork } from "./model";
import { readableUrl } from "@/screen/detail/model";
import { useReel } from "./context";
import { useBackdropPath } from "@/screen/detail/artwork";
import { Button } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";
import { Backdrop } from "@/design/primitives/backdrop";

const REEL_IMAGE_SIZE = "original";

const PORTRAIT_IMAGE_SIZE = "original";

const formatMoneyOrZero = (amount: number) => formatMoney(amount) ?? "$0";

function Slate({ title }: { title: string }) {
  const { project, reel } = useReel();
  const [openImage] = useModal(ImageModal);
  if (!reel) return null;
  return (
    <div
      className={cn(
        "absolute top-6 right-4 z-20 flex items-center gap-1 p-1 sm:right-6 lg:right-8",
        TONE.glass,
      )}
    >
      <span className={cn("px-3 text-content-tertiary", TONE.label)}>
        Still
      </span>
      <Button
        aria-label="View this still"
        icon
        intent="ghost"
        shape="pill"
        size="sm"
        onClick={() => {
          const src = tmdbImageUrl("backdrop", reel, "original");
          if (!src) return;
          void openImage({ alt: `Still of ${title}`, src });
        }}
        type="button"
      >
        <Icon icon="solar:maximize-square-minimalistic-linear" size={16} />
      </Button>
      <Button
        intent="ghost"
        onClick={() => project(null)}
        shape="pill"
        size="sm"
      >
        Back to the film
      </Button>
    </div>
  );
}

export function MovieBackdropHero({
  movie,
  portrait,
  tall = true,
}: {
  movie: MovieArtwork;
  portrait: string | null;
  tall?: boolean;
}) {
  const path = useBackdropPath("movie", movie.id, movie.backdropPath);
  const { reel } = useReel();
  const image = tmdbImageUrl("backdrop", path, "original");
  const still = reel ? tmdbImageUrl("backdrop", reel, REEL_IMAGE_SIZE) : null;
  if (!image) return null;

  return (
    <Backdrop
      portrait={tmdbImageUrl("poster", portrait, PORTRAIT_IMAGE_SIZE)}
      premiere
      size={tall ? "tall" : "short"}
      src={image}
      still={still}
    >
      <Slate title={movie.title} />
    </Backdrop>
  );
}

export function MovieProjection({
  movie,
}: {
  movie: Pick<MovieDetails, "backdropPath" | "id" | "title">;
}) {
  const path = useBackdropPath("movie", movie.id, movie.backdropPath);

  return (
    <DetailIntermission
      image={readableUrl(tmdbImageUrl("backdrop", path, "original"))}
      title={movie.title}
    />
  );
}

export function MoneyCount({ index, value }: { index: number; value: number }) {
  return (
    <DetailCount
      format={formatMoneyOrZero}
      index={index}
      part="value"
      value={value}
    />
  );
}
