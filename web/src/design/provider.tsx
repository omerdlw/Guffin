"use client";

import { type ReactNode, useEffect } from "react";
import {
  type ThemeComponents,
  ThemeProvider,
} from "@omerdlw/base-framework/theme";
import { Button } from "@/design/primitives/button";
import { Glyph } from "@/design/primitives/icon";
import { Spinner } from "@/design/primitives/loader";
import { FloatTip, FloatTipProvider } from "@/design/primitives/tooltip";
import { FRAMEWORK_ICONS, themes } from "@/design/framework.theme";
import { moduleMotion } from "@/design/tokens/motion";
import {
  GlassEngine as Engine,
  LiquidTouch as Touch,
} from "@omerdlw/liquid-glass/react";
import { GLASS, TOUCH } from "@/design/liquid-glass.theme";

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

export function NoTab(): null {
  useEffect(() => {
    const block = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("keydown", block, { capture: true });
    return () =>
      window.removeEventListener("keydown", block, { capture: true });
  }, []);
  return null;
}

export const GlassEngine = () => <Engine options={GLASS} />;

export const LiquidTouch = () => <Touch options={TOUCH} />;
