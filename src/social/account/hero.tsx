"use client";

import { type JSX, useState } from "react";
import {
  type AmbientPalette,
  useAmbientTheme,
} from "@omerdlw/base-framework/ambient";
import { useDockActions } from "@omerdlw/base-framework/dock";
import {
  useArrival,
  useNavigationPayload,
} from "@omerdlw/base-framework/navigation";
import { cn, FILM_CONTAINER_CLASS } from "@/design/tokens";
import { useSurfacePreload } from "@/design/dock/define";
import { DockLink } from "@/design/dock/link";
import { Backdrop } from "@/design/primitives/backdrop";
import { Button, ExternalLink } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";
import { Tooltip } from "@/design/primitives/tooltip";
import { accountHref } from "@/lib/site";
import { AccountAvatarImage } from "@/social/follows/tiles";
import { accountSettingsSurface, followsSurface } from "@/social/surfaces";
import { AccountBio } from "./bio";
import { ACCOUNT_HERO } from "./classes";
import { type ProfileLink, profileLink } from "./links";
import {
  formatCount,
  joinedLabel,
  type PublicAccount,
  profileBackdrop,
} from "./model";
import { useAccount } from "./provider";
import type { AccountCounts } from "./queries";
import { AccountPart, AccountText } from "./theme";

const LINK_REL = "nofollow ugc noopener noreferrer";

function EditProfile(): JSX.Element {
  const { openSurface } = useDockActions();
  useSurfacePreload(accountSettingsSurface);
  return (
    <Tooltip position="top" text="Edit profile">
      <Button
        aria-label="Edit profile"
        icon
        intent="ghost"
        onClick={() =>
          void accountSettingsSurface.open(openSurface, { section: "account" })
        }
        shape="pill"
        size="sm"
      >
        <Icon icon="solar:pen-bold" size={14} />
      </Button>
    </Tooltip>
  );
}

function Stat({ label, value }: { label: string; value: number }): JSX.Element {
  return (
    <>
      <span className={ACCOUNT_HERO.statValue}>{formatCount(value)}</span>
      <span className={ACCOUNT_HERO.statLabel}>{label}</span>
    </>
  );
}

function Stats({
  account,
  counts,
}: {
  account: PublicAccount;
  counts: AccountCounts;
}): JSX.Element {
  const { openSurface } = useDockActions();
  const { account: own } = useAccount();
  useSurfacePreload(followsSurface);
  const base = accountHref(account.username);

  const open = (tab: "followers" | "following") =>
    void followsSurface.open(openSurface, {
      data: {
        canManageRequests: own?.id === account.id,
        displayName: account.displayName || account.username,
        tab,
        userId: account.id,
        username: account.username,
      },
    });

  const shelves = [
    { key: "movies", label: "Movies", value: counts.watched },
    { key: "series", label: "Series", value: counts.series },
    { key: "lists", label: "Lists", value: counts.lists },
  ];
  const people = [
    { label: "Following", tab: "following", value: counts.following },
    { label: "Followers", tab: "followers", value: counts.followers },
  ] as const;

  return (
    <nav aria-label="Profile numbers" className="contents">
      <ul className={ACCOUNT_HERO.stats}>
        {shelves.map(({ key, label, value }) => (
          <li key={key}>
            <DockLink className={ACCOUNT_HERO.stat} href={`${base}/${key}`}>
              <Stat label={label} value={value} />
            </DockLink>
          </li>
        ))}
        {people.map(({ label, tab, value }) => (
          <li key={tab}>
            <Button className={ACCOUNT_HERO.stat} onClick={() => open(tab)}>
              <Stat label={label} value={value} />
            </Button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Facts({
  account,
  name,
}: {
  account: PublicAccount;
  name: string;
}): JSX.Element {
  const links = account.links
    .map(profileLink)
    .filter((link): link is ProfileLink => link !== null);
  const sites = links.filter((link) => link.site);
  const pages = links.filter((link) => !link.site);
  const joined = joinedLabel(account.createdAt);

  return (
    <AccountPart name="line">
      <ul aria-label="About" className={ACCOUNT_HERO.meta}>
        {account.location ? (
          <li className={ACCOUNT_HERO.fact}>
            <Icon aria-label="Location" icon="solar:map-point-bold" size={14} />
            <span className="truncate">{account.location}</span>
          </li>
        ) : null}
        {pages.map((link) => (
          <li className="min-w-0" key={link.url}>
            <ExternalLink
              className={cn(
                ACCOUNT_HERO.fact,
                "max-w-full text-content-secondary hover:text-content",
              )}
              href={link.url}
              rel={LINK_REL}
            >
              <Icon icon={link.icon} size={14} />
              <span className="truncate">{link.label}</span>
            </ExternalLink>
          </li>
        ))}
        {joined ? (
          <li className={ACCOUNT_HERO.fact}>
            <Icon icon="solar:calendar-bold" size={14} />
            {joined}
          </li>
        ) : null}
        {sites.length > 0 ? (
          <li>
            <ul
              aria-label={`${name} elsewhere`}
              className="flex items-center gap-1"
            >
              {sites.map((link) => (
                <li key={link.url}>
                  <Tooltip position="top" text={link.label}>
                    <ExternalLink
                      aria-label={`${name} on ${link.label}`}
                      className={ACCOUNT_HERO.social}
                      href={link.url}
                      rel={LINK_REL}
                    >
                      <Icon icon={link.icon} size={14} />
                    </ExternalLink>
                  </Tooltip>
                </li>
              ))}
            </ul>
          </li>
        ) : null}
      </ul>
    </AccountPart>
  );
}

export function AccountHero({
  account,
  counts,
  isOwner,
  light,
  palette = null,
}: {
  account: PublicAccount;
  counts: AccountCounts | null;
  isOwner: boolean;
  light: string | null;
  palette?: AmbientPalette | null;
}): JSX.Element {
  const cover = profileBackdrop(account.backgroundUrl);
  const arrival = useArrival();
  const [inherited] = useState(() => arrival?.payload.palette ?? undefined);
  const { palette: lit } = useAmbientTheme({
    image: light,
    initialPalette: palette?.source === light ? palette : inherited,
  });
  useNavigationPayload("palette", lit);
  const name = account.displayName || account.username;
  const bio = account.bio?.trim();

  return (
    <div className={FILM_CONTAINER_CLASS}>
      {cover ? <Backdrop size="short" src={cover} /> : null}
      <header
        className={cn(
          ACCOUNT_HERO.head,
          cover ? ACCOUNT_HERO.lifted : ACCOUNT_HERO.bare,
        )}
      >
        <div className={ACCOUNT_HERO.identity}>
          <AccountPart className={ACCOUNT_HERO.avatar} name="avatar">
            <AccountAvatarImage account={account} alt={name} />
          </AccountPart>
          <div className={ACCOUNT_HERO.about}>
            <div className={ACCOUNT_HERO.title}>
              <div className="flex min-w-0 items-center justify-center gap-1 lg:justify-start">
                <AccountText
                  as="h1"
                  className={ACCOUNT_HERO.name}
                  part="name"
                  text={name}
                />
                {isOwner ? <EditProfile /> : null}
              </div>
              <p className={ACCOUNT_HERO.handle}>
                @{account.username}
                {account.isPrivate ? " · Private" : ""}
              </p>
            </div>
            {bio ? (
              <AccountPart className={ACCOUNT_HERO.bio} name="bio">
                <AccountBio
                  bio={bio}
                  displayName={name}
                  username={account.username}
                />
              </AccountPart>
            ) : null}
            <Facts account={account} name={name} />
          </div>
        </div>
        {counts ? <Stats account={account} counts={counts} /> : null}
      </header>
    </div>
  );
}
