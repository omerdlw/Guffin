"use client";

import {
  beat,
  DOLLY,
  FOCUS,
  load,
  PRESS,
  reveal,
  fade,
  SETTLE,
  SPRING,
  STAGGER,
  SWEEP,
  TEMPO,
  TOUCH,
} from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";

const AT = {
  picture: 0,
  avatar: beat(-5),
  name: beat(-5) + beat(-6),
  along: beat(-3) + beat(-5),
};

const press = { scale: 0.96, duration: beat(-3), ease: PRESS };

const ACCOUNT = defineStage({
  parts: [
    "avatar",
    "name",
    "bio",
    "section",
    "review",
    "list",
    "tile",
    "header",
    "filters",
    "favorite",
    "stat",
    "week",
    "row",
    "calendar",
    "spread",
    "tabs",
    "backdrop",
    "entry",
    "heading",
    "bar",
    "slide",
  ] as const,
  sections: [
    "stats",
    "activity",
    "favorites",
    "recent",
    "watchlist",
    "reviews",
    "lists",
    "diary",
    "watched",
    "likes",
    "comments",
    "list",
    "ratings",
  ] as const,
  scope: "account",
  tempo: TEMPO,
  opening: 0.1,
  inset: 0.05,
  glide: { duration: beat(-1), ease: SWEEP },
  motion: {
    parts: {
      backdrop: {
        scroll: { to: { y: "13%" }, range: ["0px", "100vh"] },
        slots: {
          screen: {
            origin: "center 38%",
            enter: load(
              { opacity: 0, scale: 1.236 },
              {
                on: "ready",
                delay: AT.picture,
                duration: beat(0) + beat(-2),
                ease: DOLLY,
              },
            ),
            scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
          },
          picture: {
            enter: load(
              { bright: 0.236, saturate: 0 },
              {
                on: "ready",
                delay: AT.picture,
                duration: beat(0),
                ease: FOCUS,
              },
            ),
          },
        },
      },
      avatar: {
        enter: load(
          { opacity: 0, blur: 12, scale: 1 - beat(-4) },
          { delay: AT.avatar, ease: DOLLY },
        ),
      },
      tabs: { enter: fade(2) },
      name: {
        enter: load({ opacity: 0, blur: 12 }, { delay: AT.name }),
      },
      bio: {
        enter: load({ opacity: 0, blur: 8 }, { delay: AT.along }),
      },
      section: { enter: fade(1) },
      header: {
        enter: fade(2),
        slots: {
          rule: { enter: fade(3, { delay: beat(-6) }) },
          actions: { enter: fade(2, { delay: beat(-6) }) },
        },
      },
      slide: { enter: fade(1) },
      filters: { enter: fade(2) },
      favorite: {
        enter: fade(1),
      },
      stat: {
        enter: load(
          { opacity: 0, blur: 8 },
          { delay: AT.along, stagger: STAGGER.item, duration: beat(-2) },
        ),
        press,
      },
      week: {
        enter: fade(2),
      },
      row: { enter: fade(2) },
      calendar: { enter: fade(2) },
      spread: { enter: fade(2) },
      entry: { enter: fade(2) },
      heading: { enter: fade(2) },
      bar: {
        origin: "center bottom",
        enter: reveal(
          { scale: [1, 0] },
          { delay: beat(-3), stagger: STAGGER.word, duration: beat(-2) },
        ),
      },
      review: {
        enter: fade(1),
      },
      list: {
        enter: fade(1),
      },
      tile: {
        enter: fade(1),
        hover: { scale: 1.015, duration: beat(-2), ease: TOUCH },
        rest: { duration: beat(-1), ease: SETTLE },
        slots: {
          actions: {
            hover: {
              y: "calc(100% - var(--spacing-fib-6) + var(--spacing-fib-1) + var(--spacing-hair))",
              duration: beat(-2),
              ease: SPRING,
            },
            rest: { duration: beat(-2), ease: SETTLE },
          },
        },
      },
    },
    sections: {
      stats: { enter: fade(1) },
      activity: { enter: fade(1) },
      favorites: { enter: fade(1) },
      recent: { enter: fade(1) },
      watchlist: { enter: fade(1) },
      reviews: { enter: fade(1) },
      lists: { enter: fade(1) },
      diary: { enter: fade(1) },
      watched: { enter: fade(1) },
      likes: { enter: fade(1) },
      comments: { enter: fade(1) },
      list: { enter: fade(1) },
      ratings: { enter: fade(1) },
    },
    kinds: {
      media: {
        press,
        rest: { duration: beat(-2), ease: SETTLE },
        slots: {
          image: {
            hover: { scale: 1.055, duration: beat(-1), ease: SETTLE },
            rest: { duration: beat(-1), ease: SETTLE },
          },
        },
      },
      arrow: {
        enter: fade(3, { along: "section", delay: beat(-3) }),
        hover: { opacity: 1, duration: beat(-3), ease: TOUCH },
        rest: { duration: beat(-2), ease: SETTLE },
        press,
      },
    },
  },
});

export const AccountStageRoot = ACCOUNT.StageRoot;
export const AccountPart = ACCOUNT.Part;
export const AccountHeader = ACCOUNT.Header;
