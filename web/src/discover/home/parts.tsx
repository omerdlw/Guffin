"use client";

import type { JSX, ReactNode } from "react";
import { accountTip, Avatar, Carousel, cn, DockLink } from "@/design";
import { HEADLINE_BOX, TONE } from "@/design/tokens";
import { useAuth } from "@/social/account/auth/provider";
import { accountHref, movieHref } from "@/lib/site";
import {
  type ChapterKey,
  CHAPTERS,
  type HomeFilm,
  type Member,
  ROW_ITEM_CLASS,
  TEXT_LINK_CLASS,
} from "./model";
import { HomePart, HomeSection, HomeText } from "./theme";

export function MemberLink({
  className,
  member,
  size = 20,
}: {
  className?: string;
  member: Member;
  size?: number;
}): JSX.Element {
  return (
    <DockLink
      className={cn(
        "flex min-w-0 items-center gap-2 font-semibold text-role-action hover:text-ink",
        className,
      )}
      href={accountHref(member.username)}
      {...accountTip(member.username)}
    >
      <Avatar
        className="shrink-0 rounded-full"
        name={member.displayName}
        size={size}
        src={member.avatarUrl ?? undefined}
      />
      <span className="truncate">{member.displayName}</span>
    </DockLink>
  );
}

export function FilmTitle({
  as: Tag = "h3",
  className,
  film,
}: {
  as?: "h3" | "p";
  className?: string;
  film: HomeFilm;
}): JSX.Element {
  return (
    <Tag className={cn("flex min-w-0 items-baseline gap-2", className)}>
      <DockLink
        className={`truncate font-semibold text-role-name ${TEXT_LINK_CLASS}`}
        href={movieHref(film.id)}
      >
        {film.title}
      </DockLink>
      {film.year ? (
        <span className="shrink-0 text-role-figure tabular-nums">
          {film.year}
        </span>
      ) : null}
    </Tag>
  );
}

function ChapterHead({
  actions,
  text,
  title,
}: {
  actions?: ReactNode;
  text?: string;
  title: string;
}): JSX.Element {
  return (
    <div className="relative z-10 mb-8 flex flex-col gap-fib-4 sm:mb-10">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <HomeText
          as="h2"
          className={`${HEADLINE_BOX} min-w-0 font-zuume type-display-sm leading-none font-bold text-balance text-role-title uppercase sm:type-display-md`}
          part="title"
          text={title}
        />
        {actions ? (
          <HomePart className="max-w-full min-w-0" name="header">
            {actions}
          </HomePart>
        ) : null}
      </div>
      {text ? (
        <GuestOnly>
          <HomeText
            as="p"
            className="max-w-copy type-copy text-pretty text-role-note"
            part="blurb"
            text={text}
          />
        </GuestOnly>
      ) : null}
    </div>
  );
}

export function Chapter({
  actions,
  chapter,
  title,
}: {
  actions?: ReactNode;
  chapter: ChapterKey;
  title?: string;
}): JSX.Element {
  const entry = CHAPTERS[chapter];
  return (
    <ChapterHead
      actions={actions}
      text={entry.text}
      title={title ?? entry.title}
    />
  );
}

export function Shelf({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}): JSX.Element {
  return (
    <HomeSection className="flex w-full flex-col" cue="row">
      <ChapterHead title={title} />
      <Carousel
        arrowClassName={TONE.arrows}
        itemClassName={ROW_ITEM_CLASS}
        label={title}
        part="slide"
      >
        {children}
      </Carousel>
    </HomeSection>
  );
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const auth = useAuth();
  return auth.isAuthenticated ? null : children;
}
