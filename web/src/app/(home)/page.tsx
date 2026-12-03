import type { JSX } from "react";
import type { Metadata } from "next";
import { HomeView } from "@/features/home/components/home-view";
import { ambientImage } from "@/features/home/model";
import { getHomeFeed } from "@/features/home/queries";
import { getAmbientPalette } from "@/infrastructure/tmdb/server";
import { SITE } from "@/shared/site";

export const metadata: Metadata = {
  description: SITE.description,
  title: { absolute: SITE.name },
};

export default async function HomePage(): Promise<JSX.Element> {
  const feed = await getHomeFeed();
  const palette = await getAmbientPalette(
    ambientImage(feed.features[0]?.backdropPath ?? null),
  );
  return <HomeView feed={feed} palette={palette} />;
}
