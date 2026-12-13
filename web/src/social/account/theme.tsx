"use client";

import {
  BEAT,
  STAGGER,
  TITLES,
  deal,
  draw,
  emerge,
  focus,
  letters,
  pan,
  premiere,
  settle,
  spring,
  tally,
  unveil,
} from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";

/*
 * The opening plays on the film's timeline: the avatar where the kicker is,
 * the name as the title, the line as the facts, the bio as the tagline and the
 * figures as the ratings.
 */
const AT = TITLES;

const press = { scale: 0.96, ...spring("touch") };

const ACCOUNT = defineStage({
  parts: [
    "avatar",
    "name",
    "line",
    "bio",
    "section",
    "review",
    "star",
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
  inset: 0.2,
  glide: pan("smooth"),
  motion: {
    parts: {
      backdrop: {
        scroll: { to: { y: "13%" }, range: ["0px", "100vh"] },
        slots: {
          screen: {
            origin: "center 38%",
            enter: premiere().screen,
            scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
          },
          spill: {
            enter: premiere().spill,
          },
        },
      },
      avatar: {
        enter: emerge({ delay: AT.kicker }),
      },
      tabs: { enter: settle({ from: { opacity: 0, scale: 0.94 }, cover: 0.3 }) },
      name: {
        text: letters({ delay: AT.title }),
      },
      line: {
        enter: focus({ on: "load", delay: AT.tagline - 0.4 }),
      },
      bio: {
        enter: unveil({ on: "load", delay: AT.tagline, duration: 1.4 }),
      },
      section: { enter: settle() },
      header: {
        enter: settle(),
        slots: {
          rule: { enter: draw() },
          actions: { enter: settle() },
          reel: { enter: tally({ duration: 1 }) },
        },
      },
      slide: { enter: deal() },
      filters: { enter: settle() },
      favorite: {
        enter: deal(),
      },
      stat: {
        enter: focus({ on: "load", delay: AT.ratings, stagger: BEAT }),
        slots: {
          reel: {
            enter: tally({ on: "load", delay: AT.ratings, stagger: BEAT }),
          },
        },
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
          along: "section",
          from: { scale: [1, 0] },
          stagger: STAGGER,
          wrap: 10,
          ...spring("smooth"),
        },
      },
      review: {
        enter: unveil({ duration: 1.1 }),
      },
      star: {
        enter: draw({ delay: STAGGER * 6 }),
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
export const AccountText = ACCOUNT.Text;
export const AccountHeader = ACCOUNT.Header;
