"use client";

import { type JSX, type ReactNode, useState } from "react";
import {
  accountTip,
  Avatar,
  Carousel,
  cn,
  DockLink,
  Icon,
  MoviePosterLink,
} from "@/design";
import { HOME, RADIUS, TONE } from "@/design/tokens";
import { useAuth } from "@/social/account/auth/provider";
import { AvatarStack } from "@/social/follows/social-proof";
import { accountHref, titleHref } from "@/lib/site";
import {
  CAPTION_CLASS,
  type ChapterKey,
  CHAPTERS,
  type HomeTitle,
  type Member,
  POSTER_SIZES,
  ROW_ITEM_CLASS,
  TEXT_LINK_CLASS,
} from "./model";
import { PosterScrim } from "./scrim";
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
        "flex min-w-0 items-center gap-2 font-semibold text-content-secondary hover:text-content",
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

export function TitleName({
  as: Tag = "h3",
  className,
  title,
}: {
  as?: "h3" | "p";
  className?: string;
  title: HomeTitle;
}): JSX.Element {
  return (
    <Tag className={cn("flex min-w-0 items-baseline gap-2", className)}>
      <DockLink
        className={`truncate font-semibold text-content ${TEXT_LINK_CLASS}`}
        href={titleHref(title.media, title.id)}
      >
        {title.title}
      </DockLink>
      {title.year ? (
        <span className="shrink-0 font-normal text-content-tertiary tabular-nums">
          {title.year}
        </span>
      ) : null}
    </Tag>
  );
}

function SeriesChip(): JSX.Element {
  return (
    <span className="absolute top-2 left-2 z-10 rounded-full in-data-[mode=series]:hidden bg-surface/70 px-2 py-0.5 text-caption font-semibold tracking-label text-content-tertiary uppercase backdrop-blur-sm">
      Series
    </span>
  );
}

/** A poster that opens the right page for a film or a series. */
export function TitlePoster({
  caption,
  detail,
  overlay,
  radius = RADIUS.card,
  sizes = POSTER_SIZES,
  title,
}: {
  caption?: ReactNode;
  detail?: string | null;
  overlay?: ReactNode;
  radius?: number;
  sizes?: string;
  title: HomeTitle;
}): JSX.Element {
  return (
    <MoviePosterLink
      detail={detail}
      href={titleHref(title.media, title.id)}
      movie={title}
      overlay={
        title.media === "series" || overlay || caption ? (
          <>
            {title.media === "series" ? <SeriesChip /> : null}
            {overlay}
            {caption ? (
              <PosterScrim className="p-2.5 pt-16" tint>
                {caption}
              </PosterScrim>
            ) : null}
          </>
        ) : undefined
      }
      radius={radius}
      sizes={sizes}
    />
  );
}

/** Faces of the members behind a title, with a short line beside them. */
export function FacesCaption({
  faces,
  label,
}: {
  faces: Member[];
  label: string;
}): JSX.Element {
  return (
    <span className={CAPTION_CLASS}>
      {faces.length > 0 ? (
        <AvatarStack
          people={faces
            .slice(0, 3)
            .map((member) => ({ ...member, id: member.username }))}
          round
          size={16}
        />
      ) : null}
      <span className="truncate">{label}</span>
    </span>
  );
}

/** Which way a tab change slides: toward the tab it moved to. */
export function useSlideCue(index: number): "slidesBack" | "slidesNext" {
  const [state, setState] = useState<{
    cue: "slidesBack" | "slidesNext";
    index: number;
  }>({ cue: "slidesNext", index });
  if (state.index !== index) {
    setState({
      cue: index > state.index ? "slidesNext" : "slidesBack",
      index,
    });
  }
  return state.cue;
}

/** An arrow that nudges toward where the link goes when it is hovered. */
export function Arrow(): JSX.Element {
  return (
    <span className="inline-flex" data-arrow="">
      <Icon icon="solar:alt-arrow-right-linear" size={14} />
    </span>
  );
}

const pad = (number: number) => String(number).padStart(2, "0");

export function ChapterHead({
  actions,
  label,
  number,
  text,
  title,
}: {
  actions?: ReactNode;
  label: string;
  number?: number;
  text?: string;
  title: string;
}): JSX.Element {
  return (
    <div className="relative z-10 mb-8 flex flex-col gap-4 sm:mb-10">
      <HomeText
        as="p"
        className={`${TONE.label} text-content-tertiary tabular-nums`}
        part="mark"
        text={number ? `${pad(number)} — ${label}` : label}
      />
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <HomeText
          as="h2"
          className={HOME.chapterTitle}
          part="title"
          text={title}
        />
        {actions ? (
          <HomePart className="max-w-full min-w-0" name="header">
            {actions}
          </HomePart>
        ) : null}
      </div>
      <HomePart className="h-px w-full origin-left bg-border" name="rule" />
      {text ? (
        <GuestOnly>
          <HomeText
            as="p"
            className="max-w-measure-narrow text-callout text-pretty text-content-tertiary"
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
  number,
  title,
}: {
  actions?: ReactNode;
  chapter: ChapterKey;
  number?: number;
  title?: string;
}): JSX.Element {
  const entry = CHAPTERS[chapter];
  return (
    <ChapterHead
      actions={actions}
      label={entry.label}
      number={number}
      text={entry.text}
      title={title ?? entry.title}
    />
  );
}

export function Shelf({
  children,
  itemClassName = ROW_ITEM_CLASS,
  label,
  number,
  text,
  title,
}: {
  children: ReactNode;
  itemClassName?: string;
  label?: string;
  number?: number;
  text?: string;
  title: string;
}): JSX.Element {
  return (
    <HomeSection className="flex w-full flex-col" cue="row">
      <ChapterHead
        label={label ?? title}
        number={number}
        text={text}
        title={title}
      />
      <Carousel
        arrowClassName={TONE.arrows}
        itemClassName={itemClassName}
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
