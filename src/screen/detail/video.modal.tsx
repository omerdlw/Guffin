"use client";

import { defineModal } from "@omerdlw/base-framework/modal";
import { DETAIL } from "@/design/tokens";
import { useDimPage } from "@/screen/detail/house-lights";
import type { CastModalProps, VideoModalData } from "@/screen/detail/model";

/*
 * On its own so a page that only plays trailers (Home) does not load the
 * whole detail gallery, and the awards board under it, to open one.
 */
function VideoModalView({ data }: CastModalProps<VideoModalData>) {
  useDimPage();
  return (
    <div
      className={`aspect-video ${DETAIL.galleryModal} overflow-hidden rounded-sheet bg-surface ring-1 ring-border-strong ring-inset`}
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

export const VideoModal = defineModal({
  chrome: "bare",
  component: VideoModalView,
  position: "center",
});
