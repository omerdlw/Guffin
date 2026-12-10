import type { JSX } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { HomeView } from "@/discover/home/view";
import {
  ambientImage,
  HOME_MODE_COOKIE,
  type HomeMode,
  modeOf,
} from "@/discover/home/model";
import { getHomeFeed } from "@/discover/home/queries";
import { getAmbientPalette } from "@/server/tmdb/client";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  description: SITE.description,
  title: { absolute: SITE.name },
};

async function modeFrom(
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>,
): Promise<HomeMode> {
  const asked = (await searchParams).m;
  const fromUrl = modeOf(Array.isArray(asked) ? asked[0] : asked);
  if (fromUrl) return fromUrl;
  return modeOf((await cookies()).get(HOME_MODE_COOKIE)?.value) ?? "movies";
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}): Promise<JSX.Element> {
  const feed = await getHomeFeed(await modeFrom(searchParams));
  const palette = await getAmbientPalette(
    ambientImage(feed.features[0]?.backdropPath ?? null),
  );
  return <HomeView feed={feed} palette={palette} />;
}
