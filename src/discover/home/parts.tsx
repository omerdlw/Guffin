"use client";

import { type JSX, type ReactNode, useState } from "react";
import { cn, HEADLINE_BOX, RADIUS } from "@/design/tokens";
import { HOME } from "@/discover/home/classes";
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
  TEXT_LINK_CLASS,
} from "./model";
import { PosterScrim } from "@/design/primitives/poster-scrim";
import { HomePart, HomeText } from "./theme";
import { accountTip } from "@/design/primitives/tip";
import { Avatar } from "@/design/primitives/avatar";
import { DockLink } from "@/design/dock/link";
import { Icon } from "@/design/primitives/icon";
import { MoviePosterLink } from "@/design/primitives/media-card";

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
    <span className="absolute top-2 left-2 z-10 rounded-full in-data-[mode=series]:hidden bg-surface/70 px-2 py-0.5 text-caption font-semibold tracking-label text-content-tertiary uppercase">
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

/**
 * How a chapter is announced. A rail sets its number and name on the left and
 * draws its rule under them; a marquee centres them and draws its seam from
 * the middle out, for the one chapter that is a ceremony.
 */
export type HeadForm = "rail" | "marquee";

/**
 * The chapter's place in the programme, counted by CSS (`HOME.chapters`): set
 * large behind the chapter's name, it comes into focus and drifts slower than
 * the page, a plane further back.
 */
function Numeral({ form }: { form: HeadForm }): JSX.Element {
  return (
    <HomePart
      as="span"
      className={form === "marquee" ? HOME.numberMarquee : HOME.numberRail}
      name="number"
    >
      <span aria-hidden="true" className={HOME.chapterNumber} />
    </HomePart>
  );
}

function Blurb({ text }: { text?: string }): JSX.Element | null {
  return text ? (
    <GuestOnly>
      <HomeText as="p" className={HOME.chapterBlurb} part="blurb" text={text} />
    </GuestOnly>
  ) : null;
}

export function ChapterHead({
  actions,
  form = "rail",
  text,
  title,
}: {
  actions?: ReactNode;
  form?: HeadForm;
  text?: string;
  title: string;
}): JSX.Element {
  if (form === "marquee") {
    return (
      <div className={HOME.marqueeHead}>
        <Numeral form="marquee" />
        <HomeText
          as="h2"
          className={`${HEADLINE_BOX} ${HOME.marqueeTitle}`}
          part="marquee"
          text={title}
        />
        <HomePart className={HOME.seam} name="seam" />
        <Blurb text={text} />
        {actions ? (
          <HomePart className="max-w-full min-w-0" name="header">
            {actions}
          </HomePart>
        ) : null}
      </div>
    );
  }
  return (
    <div className={HOME.railHead}>
      <Numeral form="rail" />
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-baseline gap-4 sm:gap-5">
          <HomeText
            as="h2"
            className={HOME.chapterTitle}
            part="title"
            text={title}
          />
        </div>
        {actions ? (
          <HomePart className="max-w-full min-w-0" name="header">
            {actions}
          </HomePart>
        ) : null}
      </div>
      <HomePart className="h-px w-full origin-left bg-border" name="rule" />
      <Blurb text={text} />
    </div>
  );
}

export function Chapter({
  actions,
  chapter,
  form,
  title,
}: {
  actions?: ReactNode;
  chapter: ChapterKey;
  form?: HeadForm;
  title?: string;
}): JSX.Element {
  const entry = CHAPTERS[chapter];
  return (
    <ChapterHead
      actions={actions}
      form={form}
      text={entry.text}
      title={title ?? entry.title}
    />
  );
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const auth = useAuth();
  return auth.isAuthenticated ? null : children;
}
