"use client";

import { createContext, type ReactNode, use, useMemo, useState } from "react";
import type { AmbientPalette } from "@omerdlw/base-framework/ambient";
import type { Moves } from "@/motion/choreography/choreo";
import {
  LINEAR,
  BEAT,
  OPENING,
  STAGGER,
  TITLES,
  deal,
  draw,
  exit,
  expose,
  land,
  pan,
  aperture,
  emerge,
  fan,
  focus,
  gather,
  letters,
  lines,
  rack,
  recede,
  settle,
  spring,
  tally,
  unveil,
  words,
} from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";
import { ambientImage } from "./model";
import { Lean } from "@/motion/effects/lean";

/** How long the reel holds a picture; reel.tsx cuts on the same time. */
const REEL_HOLD = 8.472;

const press = { scale: 0.96, ...spring("touch") };

const pressPoster = { scale: 0.97, ...spring("touch") };

const lift: Moves = {
  hover: { y: -5, ...spring("touch") },
  rest: { ...spring("smooth") },
  press,
};

const nudge: Moves = {
  hover: { x: 5, ...spring("touch") },
  rest: { ...spring("smooth") },
};

const soft: Moves = {
  leave: { to: { opacity: 0 }, ...exit("snappy") },
};

const cutAway: Moves = {
  leave: { to: { opacity: 0, y: -8 }, ...exit("snappy") },
};

const HOME = defineStage({
  scope: "home",
  opening: OPENING,
  inset: 0.05,
  glide: pan("smooth"),
  motion: {
    parts: {
      backdrop: {
        scroll: { to: { y: "13%", opacity: 0.236 }, range: ["0px", "100vh"] },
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
      eyebrow: {
        enter: focus({ on: "load", delay: TITLES.kicker }),
      },
      headline: {
        text: letters({ delay: TITLES.title }),
      },
      logo: {
        enter: emerge({ delay: TITLES.title }),
      },
      copy: {
        enter: unveil({ on: "load", delay: TITLES.tagline }),
      },
      meta: {
        enter: focus({ on: "load", delay: TITLES.facts, stagger: BEAT }),
      },
      actions: {
        slots: {
          // the frame is there at once and what it says racks in inside
          control: {
            enter: settle({
              on: "load",
              from: { opacity: 0, scale: 0.94 },
              delay: TITLES.actions,
              stagger: STAGGER,
              cover: 0.3,
            }),
          },
          face: {
            enter: rack({
              on: "load",
              delay: TITLES.actions + STAGGER * 2,
              stagger: STAGGER,
            }),
          },
        },
      },
      // the same copy after a reel cut: short, in view, no waiting
      cutLogo: {
        enter: emerge({ on: "view", duration: 1.1, cover: 0.5 }),
      },
      cutRack: {
        enter: rack({ delay: 0 }),
      },
      // a liked heart pops once as its count comes into view
      heart: {
        enter: {
          on: "view",
          from: { opacity: 0, scale: 0.6 },
          delay: BEAT * 3,
          ...spring("snappy"),
        },
      },
      greet: {
        text: words(),
      },
      pick: {
        enter: focus({ on: "load", delay: TITLES.friends, stagger: BEAT }),
      },
      stripLine: {
        origin: "left center",
        enter: draw({ on: "load", delay: TITLES.friends, stagger: BEAT }),
      },
      tick: {
        origin: "left center",
        enter: {
          on: "load",
          from: { scale: [0, 1] },
          duration: REEL_HOLD,
          ease: LINEAR,
        },
      },
      mark: {
        enter: focus(),
      },
      slice: {
        enter: deal(),
        slots: {
          image: {
            hover: { scale: 1.055, ...spring("smooth") },
            rest: { ...spring("smooth") },
          },
        },
      },
      header: {
        enter: settle({ delay: BEAT * 4 }),
      },
      live: {
        enter: settle(),
      },
      slide: {
        enter: deal(),
      },
      poster: {
        enter: deal(),
      },
      card: {
        ...lift,
        enter: deal(),
      },
      rank: {
        ...nudge,
        enter: settle({ stagger: STAGGER }),
      },
      cover: {
        enter: aperture(),
        slots: {
          image: {
            enter: recede(),
            hover: { scale: 1.055, ...spring("smooth") },
            rest: { ...spring("smooth") },
          },
        },
      },
      lead: {
        enter: unveil({ delay: BEAT * 2 }),
      },
      byline: {
        enter: settle(),
      },
      review: {
        ...lift,
        enter: settle({ stagger: STAGGER }),
      },
      list: {
        hover: { opacity: 0.8, ...spring("touch") },
        rest: { ...spring("smooth") },
        press,
        enter: settle({ stagger: STAGGER }),
        slots: {
          // a squared-up stack fans out, each poster by its own --i
          poster: {
            enter: fan(),
          },
        },
      },
      member: {
        ...lift,
        enter: settle({ stagger: STAGGER }),
        slots: {
          avatar: {
            enter: gather({ delay: STAGGER * 2 }),
          },
        },
      },
      title: {
        text: lines(),
      },
      blurb: {
        enter: settle(),
      },
      figure: {
        enter: settle(),
        slots: {
          reel: {
            enter: tally({ stagger: BEAT }),
          },
        },
      },
      entry: {
        ...nudge,
        enter: settle({ stagger: STAGGER }),
      },
      crown: {
        enter: land(),
      },
      fan: {
        ...lift,
        enter: deal(),
      },
      rule: {
        origin: "left center",
        enter: draw({ delay: BEAT * 2 }),
      },
      tag: {
        enter: settle(),
      },
      finale: {
        enter: settle(),
      },
      pitch: {
        enter: settle(),
      },
      cta: {
        enter: settle(),
      },
    },
    sections: {
      opening: {
        scroll: {
          to: { y: -89, opacity: 0 },
          range: ["5vh", "80vh"],
        },
      },
      feature: cutAway,
      slides: {
        ...soft,
        enter: settle(),
      },
      // a tab change slides the new set in from the side the tab lies on
      slidesNext: {
        leave: { to: { opacity: 0, x: -20 }, ...exit("snappy") },
        enter: settle({ from: { opacity: 0, x: 28 } }),
      },
      slidesBack: {
        leave: { to: { opacity: 0, x: 20 }, ...exit("snappy") },
        enter: settle({ from: { opacity: 0, x: -28 } }),
      },
    },
    kinds: {
      media: {
        hover: { y: -4, ...spring("touch") },
        press: pressPoster,
        rest: { ...spring("smooth") },
        slots: {
          image: {
            hover: { scale: 1.04, ...spring("smooth") },
            rest: { ...spring("smooth") },
          },
        },
      },
      button: {
        hover: { y: -2, ...spring("touch") },
        rest: { ...spring("touch") },
        press,
      },
      segmented: {
        enter: settle({ along: "section" }),
        slots: {
          tab: {
            follow: { of: ["color"], ...spring("touch") },
            press,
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
  parts: [
    "backdrop",
    "eyebrow",
    "headline",
    "copy",
    "actions",
    "logo",
    "meta",
    "picks",
    "greet",
    "heart",
    "pick",
    "stripLine",
    "cutLogo",
    "cutRack",
    "tick",
    "mark",
    "slice",
    "header",
    "live",
    "poster",
    "title",
    "blurb",
    "figure",
    "entry",
    "crown",
    "fan",
    "slide",
    "cover",
    "quote",
    "lead",
    "byline",
    "review",
    "card",
    "rank",
    "list",
    "member",
    "rule",
    "close",
    "finale",
    "tag",
    "pitch",
    "cta",
  ],
  sections: [
    "opening",
    "feature",
    "manifesto",
    "library",
    "row",
    "watch",
    "slides",
    "slidesNext",
    "slidesBack",
    "reviews",
    "canon",
    "community",
    "join",
  ],
});

const HomeStageRoot = HOME.StageRoot;
export const HomePart = HOME.Part;
export const HomeSection = HOME.Section;
export const HomeText = HOME.Text;
export const HomeCount = HOME.Count;
export const HomeSwap = HOME.Swap;

interface Lighting {
  lead: (src: string | null) => void;
}

const LightContext = createContext<Lighting>({
  lead: () => {},
});

export const useHomeLead = () => use(LightContext).lead;

export function HomeStage({
  backdrop,
  children,
  palette = null,
}: {
  backdrop: string | null;
  children: ReactNode;
  palette?: AmbientPalette | null;
}) {
  const [lead, setLead] = useState<string | null>(null);
  const lighting = useMemo(() => ({ lead: setLead }), []);

  return (
    <HomeStageRoot
      light={lead ?? ambientImage(backdrop)}
      lightPalette={palette}
    >
      <LightContext value={lighting}>
        <Lean />
        {children}
      </LightContext>
    </HomeStageRoot>
  );
}
