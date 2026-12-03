"use client";

import {
  beat,
  DOLLY,
  FOCUS,
  load,
  PRESS,
  reveal,
  rise,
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

const PROFILE = defineStage({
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
  scroll: { period: beat(-1), gain: 1 },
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
              { blur: 34, bright: 0.236, saturate: 0 },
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
      tabs: { enter: rise(2) },
      name: {
        enter: load({ opacity: 0, blur: 12 }, { delay: AT.name }),
      },
      bio: {
        enter: load({ opacity: 0, blur: 8 }, { delay: AT.along }),
      },
      section: { enter: rise(1) },
      header: {
        enter: rise(2),
        slots: {
          rule: { enter: rise(3, { delay: beat(-6) }) },
          actions: { enter: rise(2, { delay: beat(-6) }) },
        },
      },
      slide: { enter: rise(1) },
      filters: { enter: rise(2) },
      favorite: {
        enter: rise(1),
      },
      stat: {
        enter: load(
          { opacity: 0, blur: 8 },
          { delay: AT.along, stagger: STAGGER.item, duration: beat(-2) },
        ),
        press,
      },
      week: {
        enter: rise(2),
      },
      row: { enter: rise(2) },
      calendar: { enter: rise(2) },
      spread: { enter: rise(2) },
      entry: { enter: rise(2) },
      heading: { enter: rise(2) },
      bar: {
        origin: "center bottom",
        enter: reveal(
          { scale: [1, 0] },
          { delay: beat(-3), stagger: STAGGER.word, duration: beat(-2) },
        ),
      },
      review: {
        enter: rise(1),
      },
      list: {
        enter: rise(1),
      },
      tile: {
        enter: rise(1),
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
      stats: { enter: rise(1) },
      activity: { enter: rise(1) },
      favorites: { enter: rise(1) },
      recent: { enter: rise(1) },
      watchlist: { enter: rise(1) },
      reviews: { enter: rise(1) },
      lists: { enter: rise(1) },
      diary: { enter: rise(1) },
      watched: { enter: rise(1) },
      likes: { enter: rise(1) },
      comments: { enter: rise(1) },
      list: { enter: rise(1) },
      ratings: { enter: rise(1) },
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
        enter: rise(3, { along: "section", delay: beat(-3) }),
        hover: { opacity: 1, duration: beat(-3), ease: TOUCH },
        rest: { duration: beat(-2), ease: SETTLE },
        press,
      },
    },
  },
});

export const ProfileStageRoot = PROFILE.StageRoot;
export const ProfilePart = PROFILE.Part;
export const ProfileHeader = PROFILE.Header;
