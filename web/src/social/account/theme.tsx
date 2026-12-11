"use client";

import {
  STAGGER,
  deal,
  draw,
  expose,
  land,
  pan,
  riseLines,
  settle,
  spring,
} from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";

const press = { scale: 0.96, ...spring("touch") };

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
  opening: 0.1,
  inset: 0.05,
  glide: pan("smooth"),
  motion: {
    parts: {
      backdrop: {
        scroll: { to: { y: "13%" }, range: ["0px", "100vh"] },
        slots: {
          screen: {
            origin: "center 38%",
            enter: expose().screen,
            scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
          },
          picture: {
            enter: expose().picture,
          },
        },
      },
      avatar: {
        enter: land({ on: "load" }),
      },
      tabs: { enter: settle() },
      name: {
        enter: riseLines({ on: "load", delay: STAGGER * 2 }),
      },
      bio: {
        enter: settle({ on: "load", delay: STAGGER * 4 }),
      },
      section: { enter: settle() },
      header: {
        enter: settle(),
        slots: {
          rule: { enter: draw() },
          actions: { enter: settle() },
        },
      },
      slide: { enter: deal() },
      filters: { enter: settle() },
      favorite: {
        enter: deal(),
      },
      stat: {
        enter: settle({ on: "load", delay: STAGGER * 4, stagger: STAGGER }),
        press,
      },
      week: {
        enter: settle(),
      },
      row: { enter: settle() },
      calendar: { enter: draw() },
      spread: { enter: settle() },
      entry: { enter: settle() },
      heading: { enter: settle() },
      bar: {
        origin: "center bottom",
        enter: {
          on: "view",
          from: { scale: [1, 0] },
          stagger: STAGGER,
          ...spring("smooth"),
        },
      },
      review: {
        enter: deal(),
      },
      list: {
        enter: deal(),
      },
      tile: {
        enter: deal(),
        hover: { scale: 1.015, ...spring("touch") },
        rest: { ...spring("smooth") },
        slots: {
          actions: {
            hover: {
              y: "calc(100% - 3.5rem + 0.25rem + 3px)",
              ...spring("snappy"),
            },
            rest: { ...spring("touch") },
          },
        },
      },
    },
    sections: {
      stats: { enter: settle() },
      activity: { enter: settle() },
      favorites: { enter: settle() },
      recent: { enter: settle() },
      watchlist: { enter: settle() },
      reviews: { enter: settle() },
      lists: { enter: settle() },
      diary: { enter: settle() },
      watched: { enter: settle() },
      likes: { enter: settle() },
      comments: { enter: settle() },
      list: { enter: deal() },
      ratings: { enter: settle() },
    },
    kinds: {
      media: {
        press,
        rest: { ...spring("touch") },
        slots: {
          image: {
            hover: { scale: 1.055, ...spring("smooth") },
            rest: { ...spring("smooth") },
          },
        },
      },
      arrow: {
        enter: settle({ along: "section" }),
        hover: { opacity: 1, ...spring("touch") },
        rest: { ...spring("touch") },
        press,
      },
    },
  },
});

export const AccountStageRoot = ACCOUNT.StageRoot;
export const AccountPart = ACCOUNT.Part;
export const AccountHeader = ACCOUNT.Header;
