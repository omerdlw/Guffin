"use client";

import type { ReactNode } from "react";
import {
  type ThemeComponents,
  ThemeProvider,
} from "@omerdlw/base-framework/theme";
import { Button } from "@/design/components/button";
import { Glyph } from "@/design/components/icon";
import { Spinner } from "@/design/components/loader";
import {
  FloatTip,
  FloatTipProvider,
} from "@/design/components/tooltip/float-tip";
import { FRAMEWORK_ICONS, themes } from "@/design/theme";
import { moduleMotion } from "@/design/theme/motion";

const TOOLTIP_DELAY = 300;
const TOOLTIP_SKIP_DELAY = 150;

const COMPONENTS: Partial<ThemeComponents> = Object.freeze({
  Button: Button as ThemeComponents["Button"],
  Icon: Glyph,
  Spinner,
  Tooltip: FloatTip,
});

export function DesignProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      components={COMPONENTS}
      icons={FRAMEWORK_ICONS}
      motion={moduleMotion}
      themes={themes}
    >
      <FloatTipProvider
        delayDuration={TOOLTIP_DELAY}
        skipDelayDuration={TOOLTIP_SKIP_DELAY}
      >
        {children}
      </FloatTipProvider>
    </ThemeProvider>
  );
}
