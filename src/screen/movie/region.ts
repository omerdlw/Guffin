import { createStore } from "@/lib/store";
import { useStore } from "@/lib/use-store";

const REGION_KEY = "guffin:watch-region";

const REGION_CODE = /^[A-Z]{2}$/;

export const FALLBACK_REGION = "US";

export function deviceRegion(): string | null {
  const language = typeof navigator === "undefined" ? "" : navigator.language;
  const own = language.split("-")[1]?.toUpperCase();
  return own && REGION_CODE.test(own) ? own : null;
}

function savedRegion(): string | null {
  try {
    const saved = localStorage.getItem(REGION_KEY);
    return saved && REGION_CODE.test(saved) ? saved : null;
  } catch {
    return null;
  }
}

export const watchRegion = createStore<string | null>(
  () => savedRegion() ?? deviceRegion() ?? FALLBACK_REGION,
  { server: null },
);

export function saveWatchRegion(code: string): void {
  watchRegion.set(code);
  try {
    localStorage.setItem(REGION_KEY, code);
  } catch {}
}

export function useWatchRegion(codes: readonly string[]): string {
  const region = useStore(watchRegion);
  if (region && codes.includes(region)) return region;
  const own = deviceRegion();
  if (own && codes.includes(own)) return own;
  return codes.includes(FALLBACK_REGION) ? FALLBACK_REGION : (codes[0] ?? "");
}
