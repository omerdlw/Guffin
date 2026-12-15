"use client";

import { type CSSProperties, Fragment, type ReactNode } from "react";
import { Image } from "@/design/primitives/image";
import { cn, recipe, type RecipeProps } from "@/design/tokens/recipe";
import { Icon } from "@/design/primitives/icon";
import { DockLink } from "@/design/dock/link";
import { Tooltip } from "@/design/primitives/tooltip";
import { tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { movieHref } from "@/lib/site";
import { readable } from "@/motion/webgl/gl";
import { useSeriesTag } from "./series-tag";
import { cursorProps } from "@/motion/effects/cursor-props";

const ASPECT = {
  free: "",
  poster: "aspect-poster",
  square: "aspect-square",
  video: "aspect-video",
} as const;

export const mediaCardVariants = recipe({
  base: "cine-card group/media flex min-w-0 flex-col gap-1.5 outline-none",
  variants: {
    aspect: { free: "", poster: "w-full", square: "w-full", video: "w-full" },
  },
  defaultVariants: { aspect: "poster" },
});

export const mediaFrameVariants = recipe({
  base: "relative isolate overflow-hidden cut-whole",
  variants: {
    aspect: ASPECT,
    framed: { false: "", true: "bg-fill" },
  },
  defaultVariants: { aspect: "poster", framed: true },
});

type MediaCardVariants = RecipeProps<typeof mediaCardVariants>;

export type MediaCardAspect = NonNullable<MediaCardVariants["aspect"]>;

interface MediaCardImage {
  crossOrigin?: "anonymous";
  priority?: boolean;
  sizes?: string;
  src: string | null;
  srcSet?: string;
}

type DataAttributes = { [key: `data-${string}`]: string | undefined };

interface MediaCardProps extends DataAttributes {
  aspect?: MediaCardAspect;
  caption?: ReactNode;
  className?: string;
  fallbackIcon?: string;
  fallbackIconSize?: number;
  frameClassName?: string;
  framed?: boolean;
  href?: string;
  image: MediaCardImage;
  label?: string;
  onNavigated?: () => void;
  onClick?: () => void;
  overlay?: ReactNode;
  radius?: number | string;
  tooltip?: string;
}

export function MediaCard({
  aspect = "poster",
  caption,
  className,
  fallbackIcon = "solar:gallery-bold",
  fallbackIconSize = 22,
  frameClassName,
  framed = true,
  href,
  image,
  label,
  onClick,
  onNavigated,
  overlay,
  radius,
  tooltip,
  ...rest
}: MediaCardProps) {
  const style: CSSProperties = { borderRadius: radius };
  const series = useSeriesTag(href);
  const cursorLabel = series ? (series.tag ?? tooltip ?? "") : tooltip;
  const classes = cn(mediaCardVariants({ aspect }), className);

  // A picture the page reads back must not come from a copy cached without
  // CORS headers, so it is asked for under its own address.
  const readableImage = image.crossOrigin
    ? {
        src: image.src ? readable(image.src) : image.src,
        srcSet: image.srcSet
          ?.split(",")
          .map((entry) => {
            const [url, ...rest] = entry.trim().split(/\s+/);
            return [readable(url!), ...rest].join(" ");
          })
          .join(", "),
      }
    : { src: image.src, srcSet: image.srcSet };

  const body = (
    <>
      <div
        className={cn(mediaFrameVariants({ aspect, framed }), frameClassName)}
        {...cursorProps({ frame: true })}
        data-slot="frame"
        style={style}
      >
        <Image
          alt=""
          className="object-cover"
          crossOrigin={image.crossOrigin}
          fallback={
            <div className="center h-full w-full text-content-quaternary">
              <Icon icon={fallbackIcon} size={fallbackIconSize} />
            </div>
          }
          fetchPriority={image.priority ? "high" : undefined}
          loading={image.priority ? "eager" : undefined}
          sizes={image.sizes}
          src={readableImage.src}
          srcSet={readableImage.srcSet}
        />
        <Fragment key="overlay">{overlay}</Fragment>
        {framed ? (
          <>
            <span
              aria-hidden="true"
              className="glass-lens cine-lens [--glass-shadow:0_0_transparent]"
              data-glass-lazy=""
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-border ring-inset in-data-active:ring-border-control"
            />
          </>
        ) : null}
      </div>
      {caption}
    </>
  );

  let card: ReactNode;
  if (href) {
    card = (
      <DockLink
        aria-label={label}
        className={classes}
        {...cursorProps({ mode: "card", label: cursorLabel })}
        {...rest}
        data-glass-wake=""
        data-kind="media"
        onFocus={series?.load}
        onPointerEnter={series?.load}
        href={href}
        onNavigated={onNavigated}
        style={style}
      >
        {body}
      </DockLink>
    );
  } else if (onClick) {
    card = (
      <button
        aria-label={label}
        className={cn(classes, "cursor-pointer text-left")}
        {...cursorProps({ mode: "card", label: tooltip })}
        {...rest}
        data-glass-wake=""
        data-kind="media"
        onClick={onClick}
        style={style}
        type="button"
      >
        {body}
      </button>
    );
  } else {
    card = (
      <div
        className={classes}
        {...rest}
        data-glass-wake=""
        data-kind="media"
        style={style}
      >
        {body}
      </div>
    );
  }

  return tooltip ? (
    <Tooltip
      {...cursorProps({ owned: true })}
      position="top"
      text={series?.tag ?? tooltip}
    >
      {card}
    </Tooltip>
  ) : (
    card
  );
}

interface MoviePosterLinkProps {
  movie: {
    id: number;
    posterPath: string | null;
    title: string;
    year: number | null;
  };
  caption?: ReactNode;
  detail?: string | null;
  /** Where the poster leads; a film's page unless the caller says otherwise. */
  href?: string;
  onNavigated?: () => void;
  overlay?: ReactNode;
  radius?: number;
  sizes?: string;
}

const POSTER_LINK_WIDTHS = ["w185", "w342"] as const;

export function MoviePosterPlaceholder() {
  return <MediaCard framed={false} image={{ src: null }} />;
}

export function MoviePosterLink({
  caption,
  detail = null,
  href,
  movie,
  onNavigated,
  overlay,
  radius,
  sizes = "110px",
}: MoviePosterLinkProps) {
  const posterPath = movie.posterPath;
  const title = movie.year ? `${movie.title} (${movie.year})` : movie.title;
  const label = detail ? `${title}, ${detail}` : title;

  return (
    <MediaCard
      caption={caption}
      fallbackIcon="solar:clapperboard-play-bold"
      href={href ?? movieHref(movie.id)}
      image={{
        crossOrigin: "anonymous",
        sizes,
        src: tmdbImageUrl("poster", posterPath, "w342"),
        srcSet:
          tmdbImageSrcSet("poster", posterPath, POSTER_LINK_WIDTHS) ??
          undefined,
      }}
      label={label}
      onNavigated={onNavigated}
      overlay={overlay}
      radius={radius}
      tooltip={label}
    />
  );
}
