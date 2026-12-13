"use client";

import { type JSX, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useDockActions,
  useDockRegistration,
  useDockSelector,
} from "@omerdlw/base-framework/dock";
import { REGISTRY_SOURCES } from "@omerdlw/base-framework/kernel";
import {
  DockAction,
  Segmented,
  useDockCommands,
  useSurfacePreload,
} from "@/design";
import {
  accountMeta,
  DEFAULT_ACCOUNT_ICON,
  type Media,
  type PublicAccount,
} from "./model";
import { type Inbox, useAccount, useInbox } from "./provider";
import { accountSettingsSurface, followsSurface } from "@/social/surfaces";
import { accountHref } from "@/lib/site";
import { useFollow } from "@/social/follows/hooks";
type AccountTab = "films" | "inbox";

/** Pages whose content comes in a movie and a series half. */
const MEDIA_PAGES = new Set([
  "diary",
  "likes",
  "lists",
  "reviews",
  "watchlist",
]);

interface Switcher {
  items: readonly { icon?: string; key: string; label: string }[];
  label: string;
  /** Where each choice leads. */
  href: (key: string) => string;
  value: string;
}

const MEDIA_ITEMS = [
  { icon: "solar:clapperboard-play-bold", key: "movies", label: "Movies" },
  { icon: "solar:tv-bold", key: "series", label: "Series" },
] as const satisfies readonly { icon: string; key: Media; label: string }[];

const SHOW_ITEMS = [
  { icon: "solar:play-circle-bold", key: "watching", label: "Watching" },
  { icon: "solar:check-circle-bold", key: "completed", label: "Completed" },
] as const;

const INBOX_ICON = "solar:inbox-archive-bold";

const SETTINGS_ORDER = 10;

const FILMS_ITEM = {
  icon: "solar:clapperboard-play-bold",
  key: "films" as AccountTab,
  label: "Movies",
};

function AccountSwitch({
  inbox,
  inboxOpen,
  switcher,
}: {
  inbox: Inbox | null;
  inboxOpen: boolean;
  switcher: Switcher | null;
}): JSX.Element {
  const router = useRouter();
  const items = [
    ...(switcher?.items ?? [FILMS_ITEM]),
    ...(inbox
      ? [
          {
            count: inbox.count,
            icon: INBOX_ICON,
            key: "inbox",
            label: "Inbox",
          },
        ]
      : []),
  ];
  const choose = (next: string) => {
    if (next === "inbox") inbox?.open();
    else if (switcher && next !== switcher.value)
      router.push(switcher.href(next));
  };

  return (
    <DockAction>
      <Segmented
        ariaLabel={switcher?.label ?? "Movies or inbox"}
        className="h-control-md"
        items={items}
        onChange={choose}
        value={inboxOpen ? "inbox" : (switcher?.value ?? "films")}
        width="fill"
      />
    </DockAction>
  );
}

function useOwnerSettings(isOwner: boolean): void {
  const { openSurface } = useDockActions();
  useSurfacePreload(accountSettingsSurface);
  const commands = useMemo(
    () => [
      {
        icon: "solar:settings-bold",
        key: "account.settings",
        onClick: () =>
          void accountSettingsSurface.open(openSurface, {
            section: "overview",
          }),
        order: SETTINGS_ORDER,
        tooltip: "Account settings",
        visible: isOwner,
      },
    ],
    [isOwner, openSurface],
  );
  useDockCommands(commands);
}

export function AccountDock({
  account: served,
}: {
  account: PublicAccount;
}): null {
  const { account: own } = useAccount();
  const isOwner = own?.id === served.id;
  const account = isOwner ? { ...served, ...own } : served;
  const ownInbox = useInbox();
  const inboxOpen = useDockSelector((state) =>
    followsSurface.shows(state.activeSurfaceEntry?.component),
  );
  const [kept, setKept] = useState<Inbox | null>(null);
  if (ownInbox && ownInbox !== kept) setKept(ownInbox);
  const inbox = useMemo(
    () =>
      !isOwner
        ? null
        : (ownInbox ?? (inboxOpen && kept ? { ...kept, count: 0 } : null)),
    [inboxOpen, isOwner, kept, ownInbox],
  );
  useFollow({ account: served, enabled: !isOwner });
  useOwnerSettings(isOwner);
  const { avatarUrl, displayName, username } = account;
  const description = accountMeta(account);
  const pathname = usePathname();
  const search = useSearchParams();
  const root = accountHref(username);
  const section = decodeURIComponent(pathname)
    .slice(decodeURIComponent(root).length + 1)
    .split("/");
  const first = section[0];
  const page = section.length === 1 ? `${root}/${section[0]}` : null;
  const media = search.get("media") === "series" ? "series" : "movies";
  const show = search.get("show") === "completed" ? "completed" : "watching";
  const switcher = useMemo<Switcher | null>(() => {
    if (!page) return null;
    if (MEDIA_PAGES.has(first))
      return {
        href: (key) => (key === "series" ? `${page}?media=series` : page),
        items: MEDIA_ITEMS,
        label: "Movies or series",
        value: media,
      };
    if (first === "series")
      return {
        href: (key) => (key === "watching" ? page : `${page}?show=${key}`),
        items: SHOW_ITEMS,
        label: "Series in progress or completed",
        value: show,
      };
    return null;
  }, [first, media, page, show]);

  const config = useMemo(
    () => ({
      action:
        inbox || switcher ? (
          <AccountSwitch
            inbox={inbox}
            inboxOpen={inboxOpen}
            switcher={switcher}
          />
        ) : null,
      description,
      icon: avatarUrl || DEFAULT_ACCOUNT_ICON,
      path: accountHref(username),
      title: displayName || username,
    }),
    [avatarUrl, description, displayName, inbox, inboxOpen, switcher, username],
  );

  useDockRegistration(config, {
    priority: 260,
    source: REGISTRY_SOURCES.DYNAMIC,
  });
  return null;
}
