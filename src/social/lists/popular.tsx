import type { CSSProperties, JSX } from "react";
import { ListPreviewTrigger } from "./preview.trigger";
import { cn, TONE } from "@/design/tokens";
import { Header, Part, Section } from "@/motion/choreography/stage";
import { formatCompact } from "@/lib/format";
import { accountHref } from "@/lib/site";
import { countTitles, type PopularList } from "@/social/lists/model";
import { tmdbImageUrl } from "@/lib/tmdb";
import { accountTip } from "@/design/primitives/tip";
import { Avatar } from "@/design/primitives/avatar";
import { DockLink } from "@/design/dock/link";
import { Icon } from "@/design/primitives/icon";
import { Image } from "@/design/primitives/image";

function PopularListItem({
  index,
  list,
}: {
  index: number;
  list: PopularList;
}): JSX.Element {
  const preview = { ...list };
  return (
    <Part
      as="li"
      className="flex min-w-0 flex-col gap-3"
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
            className="max-w-full cursor-pointer truncate text-left underline decoration-transparent underline-offset-2 hover:decoration-current"
            data={preview}
          >
            {list.title}
          </ListPreviewTrigger>
        </h3>
        <div className="flex min-w-0 items-center gap-x-2 text-body text-content-tertiary tabular-nums">
          <DockLink
            className="flex min-w-0 items-center gap-2 font-medium text-content-secondary hover:text-content"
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
          <span className="shrink-0">
            {countTitles(list.itemsCount, list.kind)}
          </span>
        </div>
      </div>
      {list.description ? (
        <p className="line-clamp-2 text-body text-pretty text-content-secondary">
          {list.description}
        </p>
      ) : null}
      <div className="flex items-center gap-x-4 text-footnote text-content-tertiary tabular-nums">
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
        nameClassName={`min-w-0 ${TONE.label} text-content-secondary`}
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

export const POSTER_STACK_SLOTS = 5;

export function PosterStack({
  className,
  paths,
}: {
  className?: string;
  paths: readonly (string | null)[];
}): JSX.Element {
  return (
    <div
      aria-hidden="true"
      className={cn("flex w-full rounded-thumb", className)}
    >
      {Array.from({ length: POSTER_STACK_SLOTS }, (_, index) => {
        const path = paths[index] ?? null;
        return (
          <div
            className="relative aspect-poster w-[28%] shrink-0 overflow-hidden rounded-thumb bg-surface-raised not-first:ml-[-10%]"
            data-slot="poster"
            key={index}
            style={
              {
                "--i": index,
                zIndex: POSTER_STACK_SLOTS - index,
              } as CSSProperties
            }
          >
            {path ? (
              <Image
                alt=""
                className="object-cover"
                sizes="96px"
                src={tmdbImageUrl("poster", path, "w185")}
              />
            ) : null}
            <span className="absolute inset-0 rounded-[inherit] ring-1 ring-border-strong ring-inset" />
          </div>
        );
      })}
    </div>
  );
}
