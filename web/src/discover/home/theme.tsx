"use client";

import { createContext, type ReactNode, use, useMemo, useState } from "react";
import type { AmbientPalette } from "@omerdlw/base-framework/ambient";
import type { Curve, Moves } from "@/motion/choreography/choreo";
import {
  beat,
  DEVELOP,
  DOLLY,
  FOCUS,
  HERO,
  load,
  OPENING,
  PRESS,
  fade,
  SETTLE,
  SPRING,
  STAGGER,
  SWEEP,
  TEMPO,
  TOUCH,
} from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";
import { ambientImage } from "./model";

const LINEAR: Curve = [0, 0, 1, 1];

const AT = {
  eyebrow: 0,
  headline: beat(-5),
  meta: beat(-4),
  copy: beat(-3),
  actions: beat(-2),
  picks: HERO,
};

const REEL_HOLD = beat(4) + beat(1);

const press = { scale: 0.96, duration: beat(-3), ease: PRESS };

const lift: Moves = {
  hover: { y: -5, duration: beat(-2), ease: TOUCH },
  rest: { duration: beat(-1), ease: SETTLE },
  press,
};

const nudge: Moves = {
  hover: { x: 5, duration: beat(-2), ease: TOUCH },
  rest: { duration: beat(-1), ease: SETTLE },
};

const soft: Moves = {
  leave: { to: { opacity: 0 }, duration: beat(-2), ease: SETTLE },
};

const cutAway: Moves = {
  leave: { to: { opacity: 0 }, duration: beat(-4), ease: SETTLE },
};

const COPY_IN = beat(-2);

const HOME = defineStage({
  scope: "home",
  tempo: TEMPO,
  opening: OPENING,
  inset: 0.05,
  glide: { duration: beat(-1), ease: SWEEP },
  ink: {
    parts: {
      eyebrow: { meta: "body", figure: "ink" },
      meta: { meta: "body" },
      pick: { meta: "body" },
      cover: { label: "body", meta: "body" },
    },
  },
  motion: {
    parts: {
      backdrop: {
        scroll: { to: { y: "13%", opacity: 0.236 }, range: ["0px", "100vh"] },
        slots: {
          screen: {
            origin: "center 38%",
            enter: {
              on: "ready",
              from: { opacity: 0, scale: 1.236 },
              duration: beat(0) + beat(-2),
              ease: DOLLY,
            },
            scroll: { to: { scale: 1.055 }, range: ["0px", "100vh"] },
          },
          picture: {
            enter: {
              on: "ready",
              from: { bright: 0.236, saturate: 0 },
              duration: beat(0),
              ease: FOCUS,
            },
          },
        },
      },
      eyebrow: {
        enter: load(
          { opacity: 0, blur: 8 },
          { delay: AT.eyebrow, duration: COPY_IN },
        ),
      },
      headline: {
        enter: load(
          { opacity: 0, blur: 12 },
          { delay: AT.headline, duration: COPY_IN },
        ),
      },
      copy: {
        enter: load(
          { opacity: 0, blur: 10 },
          { delay: AT.copy, duration: COPY_IN },
        ),
      },
      actions: {
        enter: load(
          { opacity: 0, blur: 8 },
          { delay: AT.actions, duration: COPY_IN },
        ),
      },
      logo: {
        enter: load(
          { opacity: 0, blur: 12 },
          { delay: AT.headline, duration: COPY_IN },
        ),
      },
      meta: {
        enter: load(
          { opacity: 0, blur: 8 },
          { delay: AT.meta, duration: COPY_IN },
        ),
      },
      picks: {
        enter: load({ opacity: 0, blur: 8 }, { delay: AT.picks }),
      },
      pick: {
        ...lift,
        enter: load(
          { opacity: 0, blur: 8 },
          { delay: AT.picks, stagger: STAGGER.word, duration: beat(-2) },
        ),
        slots: {
          thumb: {
            follow: { of: ["opacity"], duration: beat(-1), ease: SETTLE },
          },
          image: {
            hover: { scale: 1.055, duration: beat(-1), ease: SETTLE },
            rest: { duration: beat(-1), ease: SETTLE },
          },
        },
      },
      tick: {
        origin: "left center",
        enter: load(
          { scale: [0, 1] },
          { duration: REEL_HOLD / TEMPO, ease: LINEAR },
        ),
      },
      mark: {
        enter: fade(2),
      },
      slice: {
        enter: fade(1),
        slots: {
          image: {
            hover: { scale: 1.055, duration: beat(-1), ease: SETTLE },
            rest: { duration: beat(-1), ease: SETTLE },
          },
        },
      },
      header: {
        enter: fade(2),
        slots: {
          rule: {
            enter: fade(3, { delay: beat(-6) }),
          },
        },
      },
      live: {
        enter: fade(2, { delay: beat(-6) }),
      },
      slide: {
        enter: fade(1),
      },
      poster: {
        enter: fade(1),
      },
      card: {
        ...lift,
        enter: fade(1),
      },
      rank: {
        ...nudge,
        enter: fade(2),
      },
      cover: {
        enter: fade(1, { ease: DEVELOP }),
        slots: {
          image: {
            hover: { scale: 1.055, duration: beat(-1), ease: SETTLE },
            rest: { duration: beat(-1), ease: SETTLE },
          },
        },
      },
      lead: {
        enter: fade(2),
      },
      byline: {
        enter: fade(2),
      },
      review: {
        ...lift,
        enter: fade(1),
      },
      list: {
        hover: { opacity: 0.8, duration: beat(-2), ease: TOUCH },
        rest: { duration: beat(-1), ease: SETTLE },
        press,
        enter: fade(1),
      },
      member: {
        ...lift,
        enter: fade(2),
      },
      title: {
        enter: fade(1),
      },
      blurb: {
        enter: fade(2, { delay: beat(-5) }),
      },
      figure: {
        enter: fade(2),
      },
      entry: {
        ...nudge,
        enter: fade(2),
      },
      crown: {
        enter: fade(1, { ease: DEVELOP }),
      },
      fan: {
        ...lift,
        enter: fade(1),
      },
      rule: {
        enter: fade(3),
      },
      tag: {
        enter: fade(3),
      },
      finale: {
        enter: fade(1),
      },
      pitch: {
        enter: fade(2),
      },
      cta: {
        enter: fade(2),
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
        enter: fade(1),
      },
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
      button: {
        hover: { y: -2, duration: beat(-3), ease: SPRING },
        rest: { duration: beat(-2), ease: SETTLE },
        press,
      },
      segmented: {
        enter: fade(2, { along: "section", delay: beat(-3) }),
        slots: {
          tab: {
            follow: { of: ["color"], duration: beat(-2), ease: SWEEP },
            press,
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
  parts: [
    "backdrop",
    "eyebrow",
    "headline",
    "copy",
    "actions",
    "logo",
    "meta",
    "picks",
    "pick",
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
    "reviews",
    "canon",
    "lists",
    "members",
    "join",
  ],
});

const HomeStageRoot = HOME.StageRoot;
export const HomePart = HOME.Part;
export const HomeSection = HOME.Section;
export const HomeText = HOME.Text;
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
      <LightContext value={lighting}>{children}</LightContext>
    </HomeStageRoot>
  );
}
