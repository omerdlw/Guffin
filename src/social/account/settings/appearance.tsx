"use client";

import { type JSX, useState } from "react";
import { Segmented } from "@/design/primitives/segmented";
import { SURFACE_STACK } from "@/design/dock/surface";
import {
  applyTheme,
  readTheme,
  type ThemeChoice,
} from "@/lib/appearance";
import { cn, TONE } from "@/design/tokens";

const THEME_ITEMS: readonly { key: ThemeChoice; label: string }[] = [
  { key: "system", label: "System" },
  { key: "light", label: "Light" },
  { key: "dark", label: "Dark" },
];

const THEME_NOTE: Record<ThemeChoice, string> = {
  dark: "Always dark",
  light: "Always light",
  system: "Follows your device's light or dark setting",
};

export function AppearancePanel(): JSX.Element {
  const [theme, setTheme] = useState<ThemeChoice>(() =>
    typeof window === "undefined" ? "system" : readTheme(),
  );
  const choose = (next: ThemeChoice) => {
    applyTheme(next);
    setTheme(next);
  };
  return (
    <div className={cn(SURFACE_STACK, "gap-2")}>
      <p className={cn(TONE.label, "px-3 text-content-tertiary")}>Theme</p>
      <Segmented
        ariaLabel="Theme"
        items={THEME_ITEMS}
        kind="value"
        onChange={choose}
        value={theme}
        width="fill"
      />
      <p className="px-3 text-footnote text-content-tertiary">
        {THEME_NOTE[theme]}
      </p>
    </div>
  );
}
