"use client";

import {
  type CSSProperties,
  type JSX,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { channels, cn } from "@/design/tokens";

interface Shade {
  ink: string;
  shade: string;
  soft: string;
}

const READ_W = 12;
const READ_H = 4;
const FOOT = 0.45;
const DEPTH = 0.2;

const cache = new WeakMap<HTMLImageElement, Shade | null>();

const mix = (value: number, toward: number, share: number) =>
  Math.round(value + (toward - value) * share);

function sample(image: HTMLImageElement): Shade | null {
  if (cache.has(image)) return cache.get(image) ?? null;
  let result: Shade | null = null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = READ_W;
    canvas.height = READ_H;
    const paint = canvas.getContext("2d", { willReadFrequently: true });
    const { naturalHeight: height, naturalWidth: width } = image;
    if (paint && width > 0 && height > 0) {
      const top = height * (1 - FOOT);
      paint.drawImage(image, 0, top, width, height - top, 0, 0, READ_W, READ_H);
      const { data } = paint.getImageData(0, 0, READ_W, READ_H);
      const sum = [0, 0, 0];
      for (let at = 0; at < data.length; at += 4) {
        sum[0]! += data[at]!;
        sum[1]! += data[at + 1]!;
        sum[2]! += data[at + 2]!;
      }
      const pixels = data.length / 4;
      const [r, g, b] = sum.map((channel) => channel / pixels) as [
        number,
        number,
        number,
      ];
      const peak = Math.max(r, g, b, 1);
      const bright = [r, g, b].map((channel) => (channel / peak) * 255);
      const tint = (share: number) =>
        channels(
          bright.map((channel) => mix(channel, 255, share)),
          1,
        );
      result = {
        ink: tint(0.88),
        shade: channels(
          [r, g, b].map((channel) => Math.round(channel * DEPTH)),
          1,
        ),
        soft: tint(0.68),
      };
    }
  } catch {
    result = null;
  }
  if (result) cache.set(image, result);
  return result;
}

/**
 * The foot of a card, shaded and lettered in the colours of the picture it
 * sits on. It reads the card's own image once it has loaded, so nothing is
 * fetched twice. Until then, or when the picture cannot be read, it falls
 * back to the page colours.
 */
export function PosterScrim({
  children,
  className,
  tint = false,
}: {
  children: ReactNode;
  className?: string;
  /** Letter every line in the picture's colour, stars aside. */
  tint?: boolean;
}): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const [shade, setShade] = useState<Shade | null>(null);

  useEffect(() => {
    const image = box.current
      ?.closest("[data-slot='frame']")
      ?.querySelector("img");
    if (!image) return;
    const read = () => setShade(sample(image));
    if (image.complete && image.naturalWidth > 0) read();
    image.addEventListener("load", read);
    return () => image.removeEventListener("load", read);
  }, []);

  const style = {
    "--scrim-ink": shade?.ink ?? "var(--color-content)",
    "--scrim-shade": shade?.shade ?? "var(--color-surface)",
    "--scrim-soft":
      shade?.soft ??
      "color-mix(in oklab, var(--color-content) 70%, transparent)",
  } as CSSProperties;

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-[linear-gradient(to_top,var(--scrim-shade)_0%,color-mix(in_srgb,var(--scrim-shade)_82%,transparent)_42%,transparent_100%)] text-left text-(--scrim-ink) ui-fade",
        tint && "[&_*:not(.text-rated)]:text-(--scrim-soft)",
        className,
      )}
      ref={box}
      style={style}
    >
      {children}
    </div>
  );
}
