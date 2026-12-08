import { type JSX, type ReactNode, Suspense } from "react";
import { DockClear } from "@/design";
import { FILM_CONTAINER_CLASS, PAGE_CLASS } from "@/design/tokens";
import { AccountDock } from "@/social/account/dock";
import { AccountHero } from "@/social/account/hero";
import { AccountHeadSkeleton } from "@/social/account/skeleton";
import { AccountTabs } from "@/social/account/toolbar";
import { profileBackdrop, profileSwatch } from "@/social/account/model";
import { AccountStageRoot } from "@/social/account/theme";
import { loadAccountPage } from "@/social/account/queries";
import { getAmbientPalette } from "@/server/tmdb/client";

async function AccountHead({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<JSX.Element> {
  const { username } = await params;
  const { account, counts } = await loadAccountPage(username);
  const palette = await getAmbientPalette(
    profileSwatch(profileBackdrop(account.backgroundUrl)),
  );
  return (
    <>
      <AccountDock account={account} />
      <AccountTabs username={account.username} />
      <AccountHero account={account} counts={counts} palette={palette} />
    </>
  );
}

export default function AccountLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ username: string }>;
}): JSX.Element {
  return (
    <AccountStageRoot>
      <main
        id="main"
        className={`ui-scene overflow-x-clip ${PAGE_CLASS}`}
        data-cinematic=""
      >
        <DockClear extra="2rem" />
        <Suspense fallback={<AccountHeadSkeleton />}>
          <AccountHead params={params} />
        </Suspense>
        <div className={`${FILM_CONTAINER_CLASS} gap-fib-5 pt-fib-6`}>
          {children}
        </div>
      </main>
    </AccountStageRoot>
  );
}
