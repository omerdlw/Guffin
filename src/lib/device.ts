export type DeviceKind = "desktop" | "mobile" | "tablet";

export interface DeviceDescription {
  browser: string;
  device: string;
  kind: DeviceKind;
}

const DEVICE_PATTERNS: [RegExp, string, DeviceKind][] = [
  [/iPhone/i, "iPhone", "mobile"],
  [/iPad/i, "iPad", "tablet"],
  [/Android.*Mobile/i, "Android", "mobile"],
  [/Android/i, "Android tablet", "tablet"],
  [/Macintosh|Mac OS X/i, "macOS", "desktop"],
  [/Windows/i, "Windows", "desktop"],
  [/CrOS/i, "Chromebook", "desktop"],
  [/Linux/i, "Linux", "desktop"],
];

const BROWSER_PATTERNS: [(userAgent: string) => boolean, string][] = [
  [(ua) => /Arc\//i.test(ua), "Arc"],
  [(ua) => /Edg\//i.test(ua), "Edge"],
  [(ua) => /OPR\/|Opera/i.test(ua), "Opera"],
  [(ua) => /Brave/i.test(ua), "Brave"],
  [(ua) => /Vivaldi/i.test(ua), "Vivaldi"],
  [(ua) => /SamsungBrowser/i.test(ua), "Samsung Internet"],
  [(ua) => /CriOS\//i.test(ua), "Chrome"],
  [(ua) => /FxiOS\//i.test(ua), "Firefox"],
  [(ua) => /Chrome\//i.test(ua) && !/Chromium/i.test(ua), "Chrome"],
  [(ua) => /Firefox\//i.test(ua), "Firefox"],
  [
    (ua) =>
      /Version\/[0-9.]+.*Safari/i.test(ua) ||
      (/Safari/i.test(ua) && /Apple/i.test(ua)),
    "Safari",
  ],
];

/** A rough browser and device name from a user agent, for people to read. */
export function describeUserAgent(userAgent: string): DeviceDescription {
  const [, device, kind] = DEVICE_PATTERNS.find(([pattern]) =>
    pattern.test(userAgent),
  ) ?? [null, "Desktop", "desktop" as const];
  const browser =
    BROWSER_PATTERNS.find(([matches]) => matches(userAgent))?.[1] ??
    "Web browser";
  return { browser, device, kind };
}
