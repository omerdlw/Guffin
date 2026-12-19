export const LINKS_MAX = 5;

export const LINK_LENGTH_MAX = 200;

export const LOCATION_LENGTH_MAX = 60;

const SITES: readonly {
  hosts: readonly string[];
  icon: string;
  label: string;
}[] = [
  {
    hosts: ["instagram.com"],
    icon: "simple-icons:instagram",
    label: "Instagram",
  },
  { hosts: ["x.com", "twitter.com"], icon: "simple-icons:x", label: "X" },
  {
    hosts: ["letterboxd.com", "boxd.it"],
    icon: "simple-icons:letterboxd",
    label: "Letterboxd",
  },
  { hosts: ["tiktok.com"], icon: "simple-icons:tiktok", label: "TikTok" },
  {
    hosts: ["youtube.com", "youtu.be"],
    icon: "simple-icons:youtube",
    label: "YouTube",
  },
  { hosts: ["github.com"], icon: "simple-icons:github", label: "GitHub" },
  {
    hosts: ["linkedin.com"],
    icon: "simple-icons:linkedin",
    label: "LinkedIn",
  },
  {
    hosts: ["threads.net", "threads.com"],
    icon: "simple-icons:threads",
    label: "Threads",
  },
  { hosts: ["bsky.app"], icon: "simple-icons:bluesky", label: "Bluesky" },
  {
    hosts: ["facebook.com"],
    icon: "simple-icons:facebook",
    label: "Facebook",
  },
  {
    hosts: ["discord.gg", "discord.com"],
    icon: "simple-icons:discord",
    label: "Discord",
  },
  { hosts: ["twitch.tv"], icon: "simple-icons:twitch", label: "Twitch" },
  { hosts: ["reddit.com"], icon: "simple-icons:reddit", label: "Reddit" },
  { hosts: ["spotify.com"], icon: "simple-icons:spotify", label: "Spotify" },
  { hosts: ["imdb.com"], icon: "simple-icons:imdb", label: "IMDb" },
];

export interface ProfileLink {
  icon: string;
  label: string;
  site: boolean;
  url: string;
}

export function normalizeLink(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(
      /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`,
    );
  } catch {
    return null;
  }
  const open = url.protocol === "https:" || url.protocol === "http:";
  if (!open || url.username || url.password) return null;
  if (!/\.[a-z][a-z0-9-]*$/i.test(url.hostname)) return null;
  return url.href.length <= LINK_LENGTH_MAX ? url.href : null;
}

export function profileLink(url: string): ProfileLink | null {
  const href = normalizeLink(url);
  if (!href) return null;
  const host = new URL(href).hostname.replace(/^www\./, "");
  const site = SITES.find(({ hosts }) =>
    hosts.some((known) => host === known || host.endsWith(`.${known}`)),
  );
  return {
    icon: site?.icon ?? "solar:link-bold",
    label: site?.label ?? host,
    site: Boolean(site),
    url: href,
  };
}
