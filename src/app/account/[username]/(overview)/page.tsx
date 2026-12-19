import type { JSX } from "react";
import { AccountOverviewView } from "@/social/account/overview";
import {
  getAccountNumbers,
  getAccountOverview,
  loadAccountPage,
} from "@/social/account/queries";
import { getSeriesOverview } from "@/social/account/series";
import { SeriesOverviewView } from "@/social/account/series-overview";
import { readMedia } from "@/social/library/model";
import type { SearchParams } from "@/lib/http";

export default async function AccountOverviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<SearchParams>;
}): Promise<JSX.Element | null> {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  const { account, isOwner, session, viewerId, visible } =
    await loadAccountPage(username);
  if (!visible) return null;

  if (readMedia(query) === "series") {
    const overview = await getSeriesOverview({
      accountId: account.id,
      session,
      viewerId,
    });
    return (
      <SeriesOverviewView
        account={account}
        isOwner={isOwner}
        overview={overview}
        viewerId={viewerId}
      />
    );
  }

  const [numbers, overview] = await Promise.all([
    getAccountNumbers({ accountId: account.id, session }),
    getAccountOverview({
      accountId: account.id,
      session,
      viewerId,
    }),
  ]);
  if (!numbers) return null;

  return (
    <AccountOverviewView
      account={account}
      isOwner={isOwner}
      numbers={numbers}
      overview={overview}
      signedIn={viewerId !== null}
    />
  );
}
