import type { JSX } from "react";
import { AccountOverviewView } from "@/social/account/overview";
import {
  getAccountNumbers,
  getAccountOverview,
  loadAccountPage,
} from "@/social/account/queries";

export default async function AccountOverviewPage({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<JSX.Element | null> {
  const { username } = await params;
  const { account, isOwner, session, viewerId, visible } =
    await loadAccountPage(username);
  if (!visible) return null;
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
