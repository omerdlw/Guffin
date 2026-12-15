"use client";

import {
  defineModal,
  type ModalContainerProps,
} from "@omerdlw/base-framework/modal";
import { DETAIL } from "@/design/tokens";
import { Image } from "@/design/primitives/image";

export type ImageModalData = {
  alt: string;
  src: string;
};

interface ModalProps<T> {
  close: (result?: unknown) => void;
  data: T;
  header: ModalContainerProps["header"];
}

function ImageModalView({ data }: ModalProps<ImageModalData>) {
  return (
    <Image
      alt={data.alt}
      className={DETAIL.imageModal}
      fit="contain"
      layout="intrinsic"
      priority
      src={data.src}
      wrapperClassName="rounded-sheet ring-1 ring-border-strong"
    />
  );
}

export const ImageModal = defineModal({
  chrome: "bare",
  component: ImageModalView,
  position: "center",
});
