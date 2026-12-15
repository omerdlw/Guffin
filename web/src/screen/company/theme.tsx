"use client";

import type { ReactNode } from "react";
import { expose } from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";

const COMPANY_STAGE = defineStage({
  scope: "company",
  parts: [
    "backdrop",
    "logo",
    "name",
    "facts",
    "stat",
    "intro",
    "header",
    "slide",
    "film",
  ],
  sections: ["shelf", "catalogue"],
  /* Only the picture has motion of its own (`motion.ts`). */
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
    },
  },
});

export const CompanyPart = COMPANY_STAGE.Part;
export const CompanySection = COMPANY_STAGE.Section;
export const CompanyHeader = COMPANY_STAGE.Header;

export function CompanyStage({ children }: { children: ReactNode }) {
  return (
    <COMPANY_STAGE.StageRoot lightLinger={0}>
      {children}
    </COMPANY_STAGE.StageRoot>
  );
}
