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
import {
  cn,
  FILM_CONTAINER_CLASS,
  pageBodyClass,
  personNameClass,
} from "@/design/tokens";
import { ACCOUNT_HERO } from "@/social/account/classes";
import {
  accountMeta,
  type PublicAccount,
  profileBackdrop,
  profileSwatch,
} from "./model";
import { useAccount } from "./provider";
import { AccountAvatarImage } from "@/social/follows/tiles";
import { followsSurface } from "@/social/surfaces";
import { formatCompact, formatWhole } from "@/lib/format";
import { accountHref } from "@/lib/site";
import { Figure } from "@/motion/choreography/stage";
import { AccountPart, AccountText } from "./theme";
import type { AccountCounts } from "./queries";
import { AccountBio } from "./bio";
import { DockLink } from "@/design/dock/link";
import { useSurfacePreload } from "@/design/dock/define";
import { Backdrop } from "@/design/primitives/backdrop";
import { Button } from "@/design/primitives/button";
function figure(value: number): string {
  return value < 10_000 ? formatWhole(value) : formatCompact(value);
}

function FigureBody({ label, value }: { label: string; value: number }) {
  return (
    <>
      <Figure className={ACCOUNT_HERO.statValue} text={figure(value)} />
      <span className={ACCOUNT_HERO.statLabel}>{label}</span>
    </>
  );
}

function Figures({
  account,
  counts,
}: {
  account: PublicAccount;
  counts: AccountCounts;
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
      href: `${base}/movies`,
      label: counts.watched === 1 ? "Movie" : "Movies",
      value: counts.watched,
    },
    {
      href: `${base}/series`,
      label: "Series",
      value: counts.series,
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
      <ul className={ACCOUNT_HERO.stats}>
        {links.map((cell, index) => (
          <AccountPart
            as="li"
            className={ACCOUNT_HERO.statCell}
            index={index}
            key={cell.href}
            name="stat"
          >
            <DockLink className={ACCOUNT_HERO.stat} href={cell.href}>
              <FigureBody label={cell.label} value={cell.value} />
            </DockLink>
          </AccountPart>
        ))}
        {social.map((cell, index) => (
          <AccountPart
            as="li"
            className={ACCOUNT_HERO.statCell}
            index={links.length + index}
            key={cell.tab}
            name="stat"
          >
            <Button
              className={ACCOUNT_HERO.stat}
              onClick={() => follows(cell.tab)}
            >
              <FigureBody label={cell.label} value={cell.value} />
            </Button>
          </AccountPart>
        ))}
      </ul>
    </nav>
  );
}

export function AccountHero({
  account,
  counts,
  palette = null,
}: {
  account: PublicAccount;
  counts: AccountCounts | null;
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
  const meta = accountMeta(account);

  return (
    <div className={FILM_CONTAINER_CLASS}>
      {backdrop ? <Backdrop src={backdrop} /> : null}
      <div className={pageBodyClass(Boolean(backdrop))}>
        <header
          className={cn(ACCOUNT_HERO.head, !backdrop && ACCOUNT_HERO.bare)}
        >
          <AccountPart className={ACCOUNT_HERO.avatar} name="avatar">
            <div
              aria-label={name}
              className={ACCOUNT_HERO.avatarFrame}
              role="img"
            >
              <AccountAvatarImage account={account} alt="" />
            </div>
          </AccountPart>

          <div className={ACCOUNT_HERO.column}>
            <div className="flex flex-col items-center gap-2 md:items-start">
              <AccountText
                as="h1"
                className={cn(personNameClass(name), ACCOUNT_HERO.name)}
                part="name"
                text={name}
              />
              <AccountPart className={ACCOUNT_HERO.line} name="line">
                @{account.username}
                {meta ? ` · ${meta}` : ""}
              </AccountPart>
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

            {counts ? <Figures account={account} counts={counts} /> : null}
          </div>
        </header>
      </div>
    </div>
  );
}
