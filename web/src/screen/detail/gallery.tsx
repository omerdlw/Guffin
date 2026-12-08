"use client";

import { cornerStyle } from "@/design/tokens/corner";
import { ImageModal, type ImageModalData } from "./image.modal";
import { useEffect, useRef, useState } from "react";
import { defineModal, useModal } from "@omerdlw/base-framework/modal";
import {
  Button,
  Carousel,
  cn,
  Icon,
  MediaCard,
  type MediaCardAspect,
  Segmented,
  Tooltip,
} from "@/design";
import { type Deal, DEAL_ITEM, DETAIL, RADIUS, TONE } from "@/design/tokens";
import { useDimPage } from "@/screen/detail/house-lights";
import { useWall } from "@/motion/choreography/stage";
import {
  type CastModalProps,
  type VideoModalData,
  WALL_SIZES,
  type WallPicture,
  type WallSet,
} from "@/screen/detail/model";
import { DetailPart, DetailSection, DetailSwap } from "@/screen/detail/theme";
import { Heading } from "@/screen/detail/layout";
import { useWallSet } from "@/screen/detail/stage";
import { type MovieVideo, tmdbImageSrcSet, tmdbImageUrl } from "@/lib/tmdb";
import { backdropAttributes } from "@/lib/backdrop-store";

const WALL_REACH_STEP = 30;

const MEDIA_GRID_CLASS: Record<MediaCardAspect, string> = {
  free: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
  poster: "grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8",
  square: "grid-cols-3 sm:grid-cols-4 lg:grid-cols-6",
  video: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4",
};

function WallButton({ set }: { set: string }) {
  const wall = useWall();
  const { choose } = useWallSet();
  const button = useRef<HTMLButtonElement>(null);
  if (!wall) return null;
  return (
    <Tooltip position="top" text="See the whole gallery">
      <Button
        aria-label="See the whole gallery"
        icon
        intent="neutral"
        shape="pill"
        size="sm"
        onClick={() => {
          choose(set);
          wall.open(button.current?.closest("section") ?? null);
        }}
        ref={button}
        type="button"
      >
        <Icon icon="solar:widget-bold" size={16} />
      </Button>
    </Tooltip>
  );
}

function useWallReach(total: number) {
  const [reach, setReach] = useState(WALL_REACH_STEP);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = sentinel.current;
    if (!element || reach >= total) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setReach((count) => count + WALL_REACH_STEP);
      },
      { rootMargin: "0px 0px 100% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [reach, total]);

  return { reach, resetReach: () => setReach(WALL_REACH_STEP), sentinel };
}

function GalleryWall({
  back,
  sets,
  title,
}: {
  back: string;
  sets: WallSet[];
  title: string;
}) {
  const wall = useWall();
  const { set } = useWallSet();
  const [openImage] = useModal(ImageModal);
  const [chosenKey, setChosenKey] = useState(set ?? sets[0]?.key);
  const shown = sets.find((item) => item.key === chosenKey) ?? sets[0];
  const { reach, resetReach, sentinel } = useWallReach(
    shown?.pictures.length ?? 0,
  );

  if (!shown) return null;

  const choose = (key: string) => {
    setChosenKey(key);
    resetReach();
  };

  const open = (picture: WallPicture, index: number) => {
    if (!picture.full) return;
    const data: ImageModalData = {
      alt: `${shown.noun[0].toUpperCase()}${shown.noun.slice(1)} ${index + 1} of ${title}`,
      src: picture.full,
    };
    void openImage(data);
  };

  return (
    <div
      className={`mx-auto w-full ${DETAIL.galleryWall} px-4 pt-16 sm:px-6 sm:pt-20 lg:px-8`}
    >
      <DetailSection className="flex w-full flex-col" cue="wall">
        <Heading
          actions={
            <div className="flex items-center gap-2">
              {sets.length > 1 ? (
                <Segmented
                  ariaLabel="Gallery images"
                  items={sets.map((item) => ({
                    key: item.key,
                    label: `${item.label} ${item.pictures.length}`,
                  }))}
                  onChange={choose}
                  value={shown.key}
                />
              ) : null}
              <Button
                className={TONE.label}
                intent="neutral"
                onClick={() => wall?.close()}
                shape="pill"
                size="sm"
              >
                <Icon icon="solar:close-bold" size={14} />
                {back}
              </Button>
            </div>
          }
          title={`${title} · Gallery`}
        />
        <DetailSwap
          className={cn("grid gap-3", MEDIA_GRID_CLASS[shown.aspect])}
          cue="tiles"
          id={shown.key}
        >
          <div className="contents">
            {shown.pictures.slice(0, reach).map((picture, index) => (
              <div
                className="overflow-hidden"
                key={picture.path}
                style={cornerStyle(RADIUS.card)}
              >
                <DetailPart index={index} name="tile">
                  <MediaCard
                    {...(shown.pickable
                      ? backdropAttributes(picture.path)
                      : null)}
                    aspect={shown.aspect}
                    image={{
                      crossOrigin: picture.crossOrigin,
                      sizes: picture.sizes,
                      src: picture.src,
                      srcSet: picture.srcSet,
                    }}
                    label={`View ${shown.noun} ${index + 1} of ${title}`}
                    onClick={() => open(picture, index)}
                    radius={RADIUS.card}
                  />
                </DetailPart>
              </div>
            ))}
          </div>
        </DetailSwap>
        <div aria-hidden="true" className="h-px" ref={sentinel} />
      </DetailSection>
    </div>
  );
}

function VideoModalView({ data }: CastModalProps<VideoModalData>) {
  useDimPage();
  return (
    <div
      className={`aspect-video ${DETAIL.galleryModal} overflow-hidden rounded-sheet bg-page ring-1 ring-edge-hover ring-inset`}
    >
      <iframe
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        className="size-full"
        referrerPolicy="strict-origin-when-cross-origin"
        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(data.key)}?autoplay=1&rel=0`}
        title={data.name}
      />
    </div>
  );
}

const VideoModal = defineModal({
  chrome: "bare",
  component: VideoModalView,
  position: "center",
});

type GalleryTab = "backdrops" | "posters";

const GALLERY_TABS: Record<
  GalleryTab,
  {
    aspect: MediaCardAspect;
    deal: Deal;
    label: string;
    noun: string;
    sizes: string;
  }
> = {
  backdrops: {
    aspect: "video",
    deal: "still",
    label: "Backdrops",
    noun: "scene",
    sizes: "(min-width: 1280px) 330px, (min-width: 640px) 50vw, 100vw",
  },
  posters: {
    aspect: "poster",
    deal: "poster",
    label: "Posters",
    noun: "poster",
    sizes: "(min-width: 768px) 160px, 30vw",
  },
};

const GALLERY_TAB_ORDER: readonly GalleryTab[] = ["backdrops", "posters"];

const GALLERY_REACH_STEP = 18;

const THUMBNAIL_WIDTHS = {
  gallery: {
    backdrops: ["w300", "w780", "w1280", "original"],
    posters: ["w185", "w342", "w500", "w780", "original"],
  },
  wall: {
    backdrops: ["w300", "w780", "w1280", "original"],
    posters: ["w185", "w342", "w500", "w780", "original"],
  },
} as const;

function thumbnailFor(
  variant: "gallery" | "wall",
  tab: GalleryTab,
  path: string,
) {
  const widths = THUMBNAIL_WIDTHS[variant];
  if (tab === "backdrops") {
    return {
      crossOrigin: "anonymous" as const,
      src: tmdbImageUrl("backdrop", path, "original"),
      srcSet: tmdbImageSrcSet("backdrop", path, widths.backdrops) ?? undefined,
    };
  }
  return {
    crossOrigin: undefined,
    src: tmdbImageUrl("poster", path, "original"),
    srcSet: tmdbImageSrcSet("poster", path, widths.posters) ?? undefined,
  };
}

function galleryOriginal(tab: GalleryTab, path: string) {
  return tab === "backdrops"
    ? tmdbImageUrl("backdrop", path, "original")
    : tmdbImageUrl("poster", path, "original");
}

const pluralizeVideoType = (type: string) =>
  type.endsWith("s") ? type : `${type}s`;

export function DetailGallery({
  backdrops,
  now = false,
  posters,
  title,
}: {
  backdrops: readonly string[];
  now?: boolean;
  posters: readonly string[];
  title: string;
}) {
  const [openImage] = useModal(ImageModal);
  const sets: Record<GalleryTab, readonly string[]> = { backdrops, posters };
  const available = GALLERY_TAB_ORDER.filter((key) => sets[key].length > 0);
  const [shelf, setShelf] = useState<{ reach: number; tab: GalleryTab }>({
    reach: GALLERY_REACH_STEP,
    tab: available[0] ?? "backdrops",
  });
  const key = available.includes(shelf.tab) ? shelf.tab : available[0];
  const total = key ? sets[key].length : 0;
  const more = () =>
    setShelf((current) =>
      current.reach < total
        ? { ...current, reach: current.reach + GALLERY_REACH_STEP }
        : current,
    );
  if (!key) return null;

  const images = sets[key].slice(0, shelf.reach);
  const view = GALLERY_TABS[key];
  const choose = (tab: GalleryTab) =>
    setShelf({ reach: GALLERY_REACH_STEP, tab });

  const open = (path: string, index: number) => {
    const full = galleryOriginal(key, path);
    if (!full) return;
    void openImage({
      alt: `${view.noun[0].toUpperCase()}${view.noun.slice(1)} ${index + 1} of ${title}`,
      src: full,
    });
  };

  return (
    <DetailSection className="flex w-full flex-col" cue="shelf" now={now}>
      <Heading
        actions={
          <div className="flex items-center gap-2">
            {available.length > 1 ? (
              <Segmented
                ariaLabel="Gallery images"
                className="min-w-0"
                items={available.map((itemKey) => ({
                  key: itemKey,
                  label: `${GALLERY_TABS[itemKey].label} ${sets[itemKey].length}`,
                }))}
                onChange={choose}
                value={key}
              />
            ) : null}
            <WallButton set={key} />
          </div>
        }
        title="Gallery"
      />
      <DetailSwap cue="slides" id={key} now={now}>
        <div>
          <Carousel
            arrowClassName={TONE.arrows}
            deal={view.deal}
            itemClassName={
              key === "backdrops" && total === 1 ? "w-full" : DEAL_ITEM
            }
            label={view.label}
            onNearEnd={more}
            part="slide"
          >
            {images.map((path, index) => {
              const label = `View ${view.noun} ${index + 1} of ${title}`;
              const shown = thumbnailFor("gallery", key, path);
              return (
                <MediaCard
                  key={path}
                  {...(key === "backdrops" ? backdropAttributes(path) : null)}
                  aspect={view.aspect}
                  image={{
                    crossOrigin: shown.crossOrigin,
                    sizes: view.sizes,
                    src: shown.src,
                    srcSet: shown.srcSet,
                  }}
                  label={label}
                  onClick={() => open(path, index)}
                  radius={RADIUS.card}
                />
              );
            })}
          </Carousel>
        </div>
      </DetailSwap>
    </DetailSection>
  );
}

export function DetailGalleryWall({
  back = "Back to the film",
  backdrops,
  posters,
  title,
}: {
  back?: string;
  backdrops: readonly string[];
  posters: readonly string[];
  title: string;
}) {
  const sets: WallSet[] = GALLERY_TAB_ORDER.flatMap((key) => {
    const images = key === "backdrops" ? backdrops : posters;
    if (images.length === 0) return [];
    const view = GALLERY_TABS[key];
    const pickable = key === "backdrops";
    return [
      {
        aspect: view.aspect,
        key,
        label: view.label,
        noun: view.noun,
        pictures: images.map((path) => {
          const shown = thumbnailFor("wall", key, path);
          return {
            crossOrigin: shown.crossOrigin,
            full: galleryOriginal(key, path),
            path,
            sizes: key === "backdrops" ? WALL_SIZES.video : WALL_SIZES.poster,
            src: shown.src,
            srcSet: shown.srcSet,
          };
        }),
        pickable,
      },
    ];
  });
  return <GalleryWall back={back} sets={sets} title={title} />;
}

export function DetailVideos({
  types,
  videos,
}: {
  types: string[];
  videos: MovieVideo[];
}) {
  const [openVideo] = useModal(VideoModal);
  const [type, setType] = useState(types[0] ?? "");
  if (types.length === 0) return null;

  const visible = videos.filter((v) => v.site === "YouTube" && v.type === type);

  return (
    <DetailSection className="flex w-full flex-col" cue="shelf">
      <Heading
        actions={
          <Segmented
            ariaLabel="Video type"
            items={types.map((t) => ({ key: t, label: pluralizeVideoType(t) }))}
            onChange={setType}
            value={type}
          />
        }
        title="Videos"
      />

      <DetailSwap cue="slides" id={type}>
        <Carousel
          arrowClassName={TONE.arrows}
          deal="still"
          itemClassName={visible.length === 1 ? "w-full" : DEAL_ITEM}
          label="Videos"
          part="slide"
        >
          {visible.map((video) => (
            <MediaCard
              key={video.id}
              aspect="video"
              fallbackIcon="solar:video-frame-play-horizontal-bold"
              image={{
                sizes:
                  "(min-width: 1280px) 330px, (min-width: 640px) 50vw, 100vw",
                src: `https://img.youtube.com/vi/${encodeURIComponent(video.key)}/hqdefault.jpg`,
              }}
              label={`Play ${video.name}`}
              radius={RADIUS.card}
              onClick={() => {
                void openVideo({
                  key: video.key,
                  name: video.name,
                });
              }}
              overlay={
                <>
                  <div className="center pointer-events-none absolute inset-0 text-ink">
                    <Icon icon="solar:play-circle-bold" size={48} />
                  </div>
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-page/80 to-transparent p-3 text-left">
                    <h3 className="truncate type-body font-semibold text-role-name">
                      {video.name}
                    </h3>
                  </div>
                </>
              }
            />
          ))}
        </Carousel>
      </DetailSwap>
    </DetailSection>
  );
}
