/**
 * Light, dark or the device's own choice. The choice lives in localStorage;
 * THEME_SCRIPT runs before paint and writes the resolved theme to
 * `data-theme` on <html>, which `styles/themes/light.css` reads. With no
 * script (or no storage) the page stays dark.
 */
export const THEME_CHOICES = ["system", "light", "dark"] as const;

export type ThemeChoice = (typeof THEME_CHOICES)[number];

export const THEME_KEY = "guffin-theme";

const LIGHT_QUERY = "(prefers-color-scheme: light)";

export const THEME_SCRIPT = `(function(){var d=document.documentElement,m=matchMedia(${JSON.stringify(LIGHT_QUERY)});function c(){try{return localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){return null}}function a(){var v=c();d.dataset.theme=v==="light"||v==="dark"?v:m.matches?"light":"dark"}a();m.addEventListener("change",a);addEventListener("storage",function(e){if(e.key===${JSON.stringify(THEME_KEY)})a()})})()`;

const isChoice = (value: unknown): value is ThemeChoice =>
  THEME_CHOICES.includes(value as ThemeChoice);

export function readTheme(): ThemeChoice {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return isChoice(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

export function applyTheme(choice: ThemeChoice): void {
  try {
    if (choice === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Storage can be off; the choice then lasts until the page reloads.
  }
  document.documentElement.dataset.theme =
    choice === "system"
      ? matchMedia(LIGHT_QUERY).matches
        ? "light"
        : "dark"
      : choice;
}
