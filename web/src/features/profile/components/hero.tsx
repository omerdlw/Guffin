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
import { cn, DockLink, useSurfacePreload } from "@/ui";
import {
  FILM_CONTAINER_CLASS,
  pageBodyClass,
  personNameClass,
  PROFILE_HERO,
} from "@/ui/tokens";
import { AccountAvatarImage } from "@/features/account/components/tiles";
import type { PublicAccount } from "@/features/account/model";
import { useAccount } from "@/features/account/provider";
import { DetailBackdrop } from "@/features/detail-page/components/stage";
import { followsSurface } from "@/features/social/surfaces";
import { formatCompact, formatWhole } from "@/shared/format";
import { accountHref } from "@/shared/site";
import { profileBackdrop, profileSwatch } from "../model";
import { ProfilePart } from "../motion";
import type { ProfileCounts } from "../queries";
import { ProfileBio } from "./bio";

function figure(value: number): string {
  return value < 10_000 ? formatWhole(value) : formatCompact(value);
}

function FigureBody({ label, value }: { label: string; value: number }) {
  return (
    <>
      <span className={PROFILE_HERO.statValue}>{figure(value)}</span>
      <span className={PROFILE_HERO.statLabel}>{label}</span>
    </>
  );
}

function Figures({
  account,
  counts,
}: {
  account: PublicAccount;
  counts: ProfileCounts;
}) {
  const { openSurface } = useDockActions();
  const { account: own } = useAccount();
  useSurfacePreload(followsSurface);
  const base = accountHref(account.username);

  const follows = (tab: "followers" | "following") =>
    void followsSurface.open(openSurface, {
      data: {
        canManageRequests: own?.id === account.id,
        displayName: account.displayName || account.username,
        tab,
        userId: account.id,
        username: account.username,
      },
    });

  const links = [
    {
      href: `${base}/watched`,
      label: counts.watched === 1 ? "Film" : "Films",
      value: counts.watched,
    },
    { href: `${base}/watchlist`, label: "Watchlist", value: counts.watchlist },
    {
      href: `${base}/lists`,
      label: counts.lists === 1 ? "List" : "Lists",
      value: counts.lists,
    },
  ];
  const social = [
    { label: "Following", tab: "following", value: counts.following },
    {
      label: counts.followers === 1 ? "Follower" : "Followers",
      tab: "followers",
      value: counts.followers,
    },
  ] as const;

  return (
    <nav aria-label="Profile numbers">
      <ul className={PROFILE_HERO.stats}>
        {links.map((cell, index) => (
          <ProfilePart
            as="li"
            className={PROFILE_HERO.statCell}
            index={index}
            key={cell.href}
            name="stat"
          >
            <DockLink className={PROFILE_HERO.stat} href={cell.href}>
              <FigureBody label={cell.label} value={cell.value} />
            </DockLink>
          </ProfilePart>
        ))}
        {social.map((cell, index) => (
          <ProfilePart
            as="li"
            className={PROFILE_HERO.statCell}
            index={links.length + index}
            key={cell.tab}
            name="stat"
          >
            <button
              className={PROFILE_HERO.stat}
              onClick={() => follows(cell.tab)}
              type="button"
            >
              <FigureBody label={cell.label} value={cell.value} />
            </button>
          </ProfilePart>
        ))}
      </ul>
    </nav>
  );
}

export function ProfileHero({
  account,
  counts,
  palette = null,
}: {
  account: PublicAccount;
  counts: ProfileCounts | null;
  palette?: AmbientPalette | null;
}): JSX.Element {
  const backdrop = profileBackdrop(account.backgroundUrl);
  const swatch = profileSwatch(backdrop);
  const arrival = useArrival();
  const [inherited] = useState(() => arrival?.payload.palette ?? undefined);
  const { palette: lit } = useAmbientTheme({
    image: swatch,
    initialPalette: palette?.source === swatch ? palette : inherited,
  });
  useNavigationPayload("palette", lit);
  const name = account.displayName || account.username;
  const bio = account.bio?.trim();

  return (
    <div className={FILM_CONTAINER_CLASS}>
      {backdrop ? <DetailBackdrop src={backdrop} /> : null}
      <div className={pageBodyClass(Boolean(backdrop))}>
        <header
          className={cn(PROFILE_HERO.head, !backdrop && PROFILE_HERO.bare)}
        >
          <ProfilePart className={PROFILE_HERO.avatar} name="avatar">
            <div
              aria-label={name}
              className={PROFILE_HERO.avatarFrame}
              role="img"
            >
              <AccountAvatarImage account={account} alt="" />
            </div>
          </ProfilePart>

          <ProfilePart
            as="h1"
            className={cn(personNameClass(name), PROFILE_HERO.name)}
            name="name"
          >
            {name}
          </ProfilePart>

          {counts ? <Figures account={account} counts={counts} /> : null}

          {bio ? (
            <ProfilePart className={PROFILE_HERO.bio} name="bio">
              <ProfileBio
                bio={bio}
                displayName={name}
                username={account.username}
              />
            </ProfilePart>
          ) : null}
        </header>
      </div>
    </div>
  );
}
