import type { JSX, ReactNode } from "react";
import type { Metadata } from "next";
import { Geist, Newsreader, Ultra } from "next/font/google";
import localFont from "next/font/local";
import { connection } from "next/server";
import { LOADING_HANDOFF_SCRIPT } from "@/app/_route/handoff";
import { THEME_SCRIPT } from "@/lib/appearance";
import { TMDB_IMAGE_BASE_URL } from "@/lib/tmdb";
import { SITE } from "@/lib/site";
import { Providers } from "./providers";
import "./globals.css";

const geist = Geist({
  subsets: ["latin", "latin-ext"],
  variable: "--font-geist",
});

const newsreader = Newsreader({
  axes: ["opsz"],
  style: ["normal", "italic"],
  subsets: ["latin", "latin-ext"],
  variable: "--font-newsreader",
});

const zuume = localFont({
  src: [
    {
      path: "../design/fonts/zuume-bold.woff2",
      style: "normal",
      weight: "700",
    },
  ],
  variable: "--font-zuume",
});

const ultra = Ultra({
  preload: false,
  subsets: ["latin"],
  variable: "--font-rating",
  weight: "400",
});

const IMAGE_ORIGIN = new URL(TMDB_IMAGE_BASE_URL).origin;

export const metadata: Metadata = {
  description: SITE.description,
  metadataBase: new URL(SITE.url),
  title: {
    default: SITE.name,
    template: "%s",
  },
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}): Promise<JSX.Element> {
  await connection();

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link href={IMAGE_ORIGIN} rel="preconnect" />
        <link crossOrigin="anonymous" href={IMAGE_ORIGIN} rel="preconnect" />
      </head>
      <body
        className={`${geist.variable} ${geist.className} ${newsreader.variable} ${zuume.variable} ${ultra.variable} text-content antialiased`}
        suppressHydrationWarning
      >
        <script dangerouslySetInnerHTML={{ __html: LOADING_HANDOFF_SCRIPT }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
