import type { JSX } from "react";
import {
  ActivityCalendar,
  ActivityFilters,
  ActivityTimeline,
} from "@/social/account/activity";
import { ACTIVITY_GROUPS, readActivityGroup } from "@/social/account/model";
import {
  getActivityPage,
  getAccountNumbers,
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
  const group = readActivityGroup(query);
  const [numbers, page] = await Promise.all([
    getAccountNumbers({ accountId: account.id, session }),
    getActivityPage({ account, group, session }),
  ]);
  if (!numbers) return null;

  const actor = {
    displayName: isOwner ? "You" : account.displayName || account.username,
    username: account.username,
  };

  return (
    <>
      <ActivityCalendar days={numbers.activity} />
      <ActivityFilters
        base={`${accountHref(account.username)}/activity`}
        group={group}
      />
      {page.items.length > 0 ? (
        <ActivityTimeline actor={actor} group={group} page={page} />
      ) : (
        <p className="py-fib-6 text-center type-body text-content-tertiary">
          {group !== "all"
            ? `No ${ACTIVITY_GROUPS[group].label.toLowerCase()} activity yet`
            : isOwner
              ? "What you do on Guffin shows up here"
              : "No activity yet"}
        </p>
      )}
    </>
  );
}
