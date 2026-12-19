import type { JSX } from "react";
import {
  ActivityCalendar,
  ActivityFilters,
  ActivityTimeline,
} from "@/social/account/activity";
import { ACTIVITY_GROUPS, readActivityGroup } from "@/social/account/model";
import { readMedia } from "@/social/library/model";
import {
  activityDays,
  getActivityPage,
  loadAccountPage,
} from "@/social/account/queries";
import type { SearchParams } from "@/lib/http";
import { accountHref } from "@/lib/site";

export default async function AccountActivityPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<SearchParams>;
}): Promise<JSX.Element | null> {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  const { account, isOwner, session, visible } =
    await loadAccountPage(username);
  if (!visible) return null;
  const media = readMedia(query);
  const group = readActivityGroup(query, media);
  const [days, page] = await Promise.all([
    activityDays(session, account.id, media),
    getActivityPage({ account, group, media, session }),
  ]);

  const actor = {
    displayName: isOwner ? "You" : account.displayName || account.username,
    username: account.username,
  };

  return (
    <>
      <ActivityCalendar days={days} />
      <ActivityFilters
        base={`${accountHref(account.username)}/activity`}
        group={group}
        keep={media === "series" ? "media=series" : undefined}
        media={media}
      />
      {page.items.length > 0 ? (
        <ActivityTimeline
          actor={actor}
          group={group}
          media={media}
          page={page}
        />
      ) : (
        <p className="py-14 text-center text-body text-content-tertiary">
          {group !== "all"
            ? `No ${ACTIVITY_GROUPS[media][group]?.label.toLowerCase()} activity yet`
            : isOwner
              ? media === "series"
                ? "Episodes you watch and series you rate show up here"
                : "What you do on Guffin shows up here"
              : "No activity yet"}
        </p>
      )}
    </>
  );
}
