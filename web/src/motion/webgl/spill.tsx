"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion, useTransform } from "motion/react";
import {
  PORTRAIT_MEDIA,
  SPILL_BANDS,
  SPILL_BOX,
  SPILL_MASK,
  spillDrained,
  spillLit,
} from "@/design/components/backdrop";
import type { Rgb } from "@/design/foundations/colour";
import { cn } from "@/design/recipe";
import { EXPOSURE_KEY, exposureGain, pictureKey } from "./exposure";
import { readable } from "./gl";
import { useScrollY } from "./projection";

const FOOT = 0.25;

const DRAIN = 0.94;

const READ_W = 96;

const READ_H = 16;

async function readFoot(src: string): Promise<Rgb[] | null> {
  const picture = new Image();
  picture.crossOrigin = "anonymous";
  picture.decoding = "async";
  picture.src = readable(src);
  try {
    await picture.decode();
  } catch {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = READ_W;
  canvas.height = READ_H;
  const paint = canvas.getContext("2d", { willReadFrequently: true });
  if (!paint) return null;
  paint.imageSmoothingQuality = "high";
  const { naturalHeight: height, naturalWidth: width } = picture;
  const top = height * (1 - FOOT);
  paint.drawImage(picture, 0, top, width, height - top, 0, 0, READ_W, READ_H);
  let data: Uint8ClampedArray;
  try {
    data = paint.getImageData(0, 0, READ_W, READ_H).data;
  } catch {
    return null;
  }
  const gain = exposureGain(pictureKey(picture) ?? EXPOSURE_KEY);
  const span = READ_W / SPILL_BANDS;
  return Array.from({ length: SPILL_BANDS }, (_, band) => {
    const sum = [0, 0, 0];
    let count = 0;
    for (let y = 0; y < READ_H; y++) {
      for (let x = Math.floor(band * span); x < (band + 1) * span; x++) {
        const at = (y * READ_W + x) * 4;
        sum[0] += data[at] ?? 0;
        sum[1] += data[at + 1] ?? 0;
        sum[2] += data[at + 2] ?? 0;
        count++;
      }
    }
    const scale = gain / count / 255;
    return [sum[0] * scale, sum[1] * scale, sum[2] * scale];
  });
}

export function Spill({
  className,
  defocusAt,
  portrait = null,
  src,
}: {
  className?: string;
  defocusAt?: (scrollY: number) => number;
  portrait?: string | null;
  src: string;
}) {
  const reduced = Boolean(useReducedMotion());
  const scrollY = useScrollY();
  const [foot, setFoot] = useState<Rgb[] | null>(null);
  const drained = useTransform(scrollY, (y) =>
    reduced ? 0 : (defocusAt?.(y) ?? 0) * DRAIN,
  );
  const lit = useTransform(drained, (amount) => 1 - amount);

  useEffect(() => {
    const film =
      portrait && matchMedia(PORTRAIT_MEDIA).matches ? portrait : src;
    let active = true;
    void readFoot(film).then((colours) => {
      if (active) setFoot(colours);
    });
    return () => {
      active = false;
    };
  }, [portrait, src]);

  if (!foot) return null;

  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute", className)}
      data-slot="spill"
      style={{
        ...SPILL_BOX,
        maskImage: SPILL_MASK,
        WebkitMaskImage: SPILL_MASK,
      }}
    >
      <motion.div
        className="absolute inset-0"
        style={{ backgroundImage: spillLit(foot), opacity: lit }}
      />
      <motion.div
        className="absolute inset-0"
        style={{ backgroundImage: spillDrained(foot), opacity: drained }}
      />
    </div>
  );
}
