import type { JSX } from "react";
import { accountTip, Avatar, DockLink, Icon } from "@/ui";
import { TONE } from "@/ui/tokens";
import { Header, Part, Section } from "@/motion/choreography/stage";
import { formatCompact, pluralize } from "@/shared/format";
import { accountHref, listHref } from "@/shared/site";
import type { PopularList } from "../model";
import { PosterStack } from "./poster-stack";

function PopularListItem({
  index,
  list,
}: {
  index: number;
  list: PopularList;
}): JSX.Element {
  const href = listHref(list.owner.username, list.slug);
  return (
    <Part
      as="li"
      className="flex min-w-0 flex-col gap-fib-3"
      index={index}
      name="list"
    >
      <DockLink
        aria-label={list.title}
        data-cursor-fit="snug"
        className="block ui-fade hover:opacity-80"
        href={href}
      >
        <PosterStack paths={list.previews} />
      </DockLink>
      <div className="flex min-w-0 flex-col gap-1.5">
        <h3 className="min-w-0 truncate type-title font-semibold text-ink">
          <DockLink
            className="underline decoration-transparent underline-offset-2 hover:decoration-current"
            href={href}
          >
            {list.title}
          </DockLink>
        </h3>
        <div className="flex min-w-0 items-center gap-x-2 type-control text-ink-muted tabular-nums">
          <DockLink
            className="flex min-w-0 items-center gap-2 font-medium text-ink-body hover:text-ink"
            href={accountHref(list.owner.username)}
            {...accountTip(list.owner.username)}
          >
            <Avatar
              className="rounded-full"
              name={list.owner.displayName}
              size={16}
              src={list.owner.avatarUrl ?? undefined}
            />
            <span className="truncate">{list.owner.displayName}</span>
          </DockLink>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{pluralize(list.itemsCount, "film")}</span>
        </div>
      </div>
      {list.description ? (
        <p className="line-clamp-2 type-body text-pretty text-ink-body">
          {list.description}
        </p>
      ) : null}
      <div className="flex items-center gap-x-4 type-meta text-ink-muted tabular-nums">
        <span className="inline-flex items-center gap-1">
          <Icon aria-label="Likes" icon="solar:heart-bold" size={12} />
          {formatCompact(list.likesCount)}
        </span>
        <span className="inline-flex items-center gap-1">
          <Icon aria-label="Reviews" icon="solar:chat-round-bold" size={12} />
          {formatCompact(list.reviewsCount)}
        </span>
      </div>
    </Part>
  );
}

export async function MoviePopularLists({
  lists,
}: {
  lists: Promise<PopularList[]>;
}): Promise<JSX.Element | null> {
  const resolved = await lists;
  if (resolved.length === 0) return null;

  return (
    <Section className="flex w-full flex-col" cue="lists">
      <Header
        nameClassName={`min-w-0 ${TONE.label} text-ink-body`}
        part="header"
        title="Popular Lists"
      />
      <ul className="grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {resolved.map((list, index) => (
          <PopularListItem index={index} key={list.id} list={list} />
        ))}
      </ul>
    </Section>
  );
}
