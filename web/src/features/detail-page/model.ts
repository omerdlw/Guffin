import type { ReactNode } from "react";
import type { MediaCardAspect } from "@/ui";
import type { Awards } from "@/infrastructure/tmdb/model";

export type AwardsGrouping = "board" | "organizations" | "timeline";

export interface WallPicture {
  crossOrigin?: "anonymous";
  full: string | null;
  path: string;
  sizes?: string;
  src: string | null;
  srcSet?: string;
}

export interface WallSet {
  aspect: MediaCardAspect;
  key: string;
  label: string;
  noun: string;
  pictures: WallPicture[];
  slot: "backdrop" | "poster";
}

export interface AwardsLook {
  button?: string;
  poster?: string;
  shape?: "card" | "pill";
}

export interface FactName {
  href?: string;
  image?: string | null;
  text: string;
}

export interface Fact {
  label: string;
  value: (index: number) => ReactNode;
}

export type ImageModalData = {
  alt: string;
  src: string;
};

export const WALL_SIZES: Record<"poster" | "video", string> = {
  poster:
    "(min-width: 1536px) 12vw, (min-width: 1024px) 16vw, (min-width: 640px) 25vw, 33vw",
  video:
    "(min-width: 1536px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
};

export const hasAwards = (awards: Awards | null): awards is Awards =>
  awards !== null && awards.organizations.length > 0;
