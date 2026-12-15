"use client";

import { type JSX, useState, useTransition } from "react";
import { globalEvents } from "@omerdlw/base-framework/events";
import { useToast } from "@omerdlw/base-framework/notification";
import { useAuth, useOpenSignIn } from "@/social/account/auth/provider";
import { PosterStack } from "@/social/lists/popular";
import { countTitles } from "@/social/lists/model";
import { ListPreviewTrigger } from "@/social/lists/preview.trigger";
import { followUserAction, unfollowUserAction } from "@/social/follows/actions";
import { SOCIAL_EVENTS } from "@/social/follows/model";
import { formatCompact } from "@/lib/format";
import { accountHref } from "@/lib/site";
import {
  type HomeList,
  type HomeMember,
  LIST_LIMIT,
  TEXT_LINK_CLASS,
} from "./model";
import { HomePart, HomeSection } from "./theme";
import { Chapter, MemberLink } from "./parts";
import { accountTip } from "@/design/primitives/tip";
import { Avatar } from "@/design/primitives/avatar";
import { DockLink } from "@/design/dock/link";
import { Icon } from "@/design/primitives/icon";
import { Toggle } from "@/design/primitives/toggle";

function ListCard({
  index,
  list,
}: {
  index: number;
  list: HomeList;
}): JSX.Element {
  const preview = {
    description: list.description,
    id: list.id,
    itemsCount: list.films,
    kind: list.kind,
    likesCount: list.likes,
    owner: list.owner,
    reviewsCount: null,
    slug: list.slug,
    title: list.title,
  };
  return (
    <HomePart
      as="li"
      className="flex min-w-0 flex-col gap-4"
      index={index}
      name="list"
    >
      <ListPreviewTrigger
        aria-label={list.title}
        className="block w-full cursor-pointer text-left ui-fade hover:opacity-80"
        data={preview}
      >
        <PosterStack paths={list.previews} />
      </ListPreviewTrigger>
      <div className="flex min-w-0 flex-col gap-1.5">
        <h3 className="min-w-0 truncate text-title text-content">
          <ListPreviewTrigger
            className={`${TEXT_LINK_CLASS} cursor-pointer truncate text-left`}
            data={preview}
          >
            {list.title}
          </ListPreviewTrigger>
        </h3>
        {list.description ? (
          <p className="line-clamp-2 text-body text-pretty text-content-tertiary">
            {list.description}
          </p>
        ) : null}
      </div>
      <div className="flex min-w-0 items-center gap-x-4 text-body text-content-tertiary tabular-nums">
        <MemberLink member={list.owner} />
        <span className="shrink-0">{countTitles(list.films, list.kind)}</span>
        <span className="inline-flex shrink-0 items-center gap-1">
          <Icon icon="solar:heart-bold" size={13} />
          {formatCompact(list.likes)}
        </span>
      </div>
    </HomePart>
  );
}

type MemberFollowState = "accepted" | "pending" | null;

function FollowButton({ member }: { member: HomeMember }): JSX.Element {
  const auth = useAuth();
  const toast = useToast();
  const openSignIn = useOpenSignIn();
  const [status, setStatus] = useState<MemberFollowState>(null);
  const [pending, start] = useTransition();

  const toggle = () => {
    if (!auth.isAuthenticated) {
      openSignIn();
      return;
    }
    const was = status;
    setStatus(was ? null : "accepted");
    start(async () => {
      const result = was
        ? await unfollowUserAction(member.id, member.username)
        : await followUserAction(member.id, member.username);
      if (!result.success) {
        setStatus(was);
        toast(result.error);
        return;
      }
      const next: MemberFollowState = result.status;
      setStatus(next);
      globalEvents.emit(SOCIAL_EVENTS.FOLLOW_CHANGE, {
        followingId: member.id,
        status: next,
      });
    });
  };

  return (
    <Toggle
      pressed={status !== null}
      intent="neutral"
      shape="pill"
      size="sm"
      disabled={pending}
      onClick={toggle}
    >
      {status === "pending" ? (
        "Requested"
      ) : status ? (
        <>
          <svg
            aria-hidden="true"
            className="check-draw"
            fill="none"
            height="12"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 12 12"
            width="12"
          >
            <path d="M2 6.5 5 9.5 10 3" />
          </svg>
          Following
        </>
      ) : (
        "Follow"
      )}
    </Toggle>
  );
}

function MemberCard({
  index,
  member,
}: {
  index: number;
  member: HomeMember;
}): JSX.Element {
  const href = accountHref(member.username);
  return (
    <HomePart
      as="li"
      className="flex min-w-0 flex-col items-center gap-3 text-center"
      index={index}
      name="member"
    >
      <DockLink
        className="flex ui-fade hover:opacity-80"
        href={href}
        {...accountTip(member.username)}
      >
        <span className="flex" data-slot="avatar">
          <Avatar
            className="rounded-full"
            name={member.displayName}
            size={72}
            src={member.avatarUrl ?? undefined}
          />
        </span>
      </DockLink>
      <div className="flex w-full min-w-0 flex-col gap-0.5">
        <DockLink
          className={`truncate text-callout font-semibold text-content ${TEXT_LINK_CLASS}`}
          href={href}
          {...accountTip(member.username)}
        >
          {member.displayName}
        </DockLink>
        <p className="truncate text-footnote text-content-tertiary tabular-nums">
          {member.reason}
        </p>
      </div>
      <div className="mt-auto">
        <FollowButton member={member} />
      </div>
    </HomePart>
  );
}

/** Lists to open and people to follow, under one heading. */
export function HomeCommunity({
  lists,
  members,
  membersTitle,
}: {
  lists: HomeList[];
  members: HomeMember[];
  membersTitle: string;
}): JSX.Element | null {
  const shown = lists.slice(0, LIST_LIMIT);
  if (shown.length === 0 && members.length === 0) return null;
  return (
    <HomeSection className="flex w-full flex-col gap-14" cue="community">
      <div className="flex flex-col">
        <Chapter
          chapter={shown.length > 0 ? "lists" : "follow"}
          title={shown.length > 0 ? undefined : membersTitle}
        />
        {shown.length > 0 ? (
          <ul className="grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((list, index) => (
              <ListCard index={index} key={list.id} list={list} />
            ))}
          </ul>
        ) : null}
      </div>
      {members.length > 0 ? (
        <div className="flex flex-col gap-8">
          {shown.length > 0 ? (
            <h3 className="text-title text-content">{membersTitle}</h3>
          ) : null}
          <ul className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-6">
            {members.map((member, index) => (
              <MemberCard index={index} key={member.id} member={member} />
            ))}
          </ul>
        </div>
      ) : null}
    </HomeSection>
  );
}
