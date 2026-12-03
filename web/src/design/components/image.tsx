"use client";

import {
  type ComponentPropsWithoutRef,
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { splitVariants } from "@omerdlw/base-framework/recipes";
import { trimToNull } from "@omerdlw/base-framework/utils";
import { recipe, type RecipeProps } from "@/design/recipe";

export const IMAGE = {
  frame: recipe({
    base: "relative overflow-hidden select-none",
    variants: {
      layout: {
        fill: "h-full w-full bg-fill",
        intrinsic: "inline-flex max-w-full",
      },
      loading: { false: "", true: "ui-skeleton" },
    },
    defaultVariants: { layout: "fill" },
  }),
  picture: recipe({
    base: "opacity-0 data-[state=loaded]:opacity-100",
    variants: {
      layout: {
        fill: "h-full w-full data-fill:absolute data-fill:inset-0 data-fill:select-none",
        intrinsic: "block max-w-full",
      },
      fit: { cover: "object-cover", contain: "object-contain" },
    },
    defaultVariants: { fit: "cover", layout: "fill" },
  }),
  fallback: recipe({
    base: "relative h-full w-full overflow-hidden select-none",
  }),
} as const;

interface ImageProps
  extends
    Omit<ComponentPropsWithoutRef<"img">, "src" | "alt">,
    RecipeProps<typeof IMAGE.picture> {
  alt?: string;
  fallback?: ReactNode;
  fill?: boolean;
  priority?: boolean;
  src?: string | null;
  wrapperClassName?: string;
}

const FAR_ROOT_MARGIN = "50% 25%";

let farSight: IntersectionObserver | null = null;

function watchDistance(frame: HTMLElement): () => void {
  if (typeof IntersectionObserver === "undefined") {
    frame.removeAttribute("data-far");
    return () => {};
  }
  farSight ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        entry.target.toggleAttribute("data-far", !entry.isIntersecting);
    },
    { rootMargin: FAR_ROOT_MARGIN },
  );
  farSight.observe(frame);
  return () => farSight?.unobserve(frame);
}

export function Image({
  alt = "",
  className,
  crossOrigin,
  decoding = "async",
  fallback,
  fetchPriority,
  fill,
  loading,
  onError,
  onLoad,
  priority = false,
  src,
  wrapperClassName,
  ...rest
}: ImageProps) {
  const [variants, props] = splitVariants(
    rest as Record<string, unknown>,
    IMAGE.frame,
    IMAGE.picture,
  ) as [Record<string, unknown>, typeof rest];
  const layout = variants.layout;
  const imageRef = useRef<HTMLImageElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const resolvedSrc = trimToNull(src);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const corsRefused = refused !== null && refused === resolvedSrc;

  const fillsFrame =
    layout !== "intrinsic" &&
    ((fill ?? (!props.width && !props.height)) || undefined);

  const waiting = Boolean(resolvedSrc) && !hasLoaded && !hasFailed;
  useEffect(() => {
    const frame = frameRef.current;
    if (!waiting || !frame) return;
    return watchDistance(frame);
  }, [waiting]);

  useEffect(() => {
    const image = imageRef.current;
    setHasLoaded(Boolean(image?.complete && image.naturalWidth > 0));
    setHasFailed(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || (hasFailed && fallback)) {
    return fallback ? (
      <div
        className={IMAGE.fallback({ className: wrapperClassName })}
        suppressHydrationWarning
      >
        {fallback}
      </div>
    ) : null;
  }

  const handleLoad = (event: SyntheticEvent<HTMLImageElement, Event>) => {
    setHasLoaded(true);
    setHasFailed(false);
    onLoad?.(event);
  };

  const handleError = (event: SyntheticEvent<HTMLImageElement, Event>) => {
    if (crossOrigin && !corsRefused) {
      setRefused(resolvedSrc);
      return;
    }
    setHasFailed(true);
    onError?.(event);
  };

  return (
    <div
      className={IMAGE.frame({
        ...variants,
        loading: !hasLoaded && !hasFailed,
        className: wrapperClassName,
      })}
      data-far=""
      ref={frameRef}
      suppressHydrationWarning
    >
      <img
        ref={imageRef}
        src={resolvedSrc}
        alt={alt}
        draggable={false}
        onDragStart={(event) => event.preventDefault()}
        className={IMAGE.picture({ ...variants, className })}
        crossOrigin={corsRefused ? undefined : crossOrigin}
        data-fill={fillsFrame}
        data-state={hasLoaded ? "loaded" : "loading"}
        onLoad={handleLoad}
        onError={handleError}
        loading={loading || (priority ? "eager" : "lazy")}
        fetchPriority={fetchPriority || (priority ? "high" : undefined)}
        decoding={decoding}
        suppressHydrationWarning
        {...props}
      />
    </div>
  );
}
