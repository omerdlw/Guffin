import { type JSX, type ReactNode, Suspense } from "react";
import { FILM_CONTAINER_CLASS, PAGE_CLASS } from "@/design/tokens";
import { AccountContent } from "@/social/account/content";
import { AccountDock } from "@/social/account/dock";
import { AccountHero } from "@/social/account/hero";
import { AccountHeadSkeleton } from "@/social/account/skeleton";
import { AccountTabs } from "@/social/account/tabs";
import { AccountStageRoot } from "@/social/account/theme";
import { getAccountLight, loadAccountPage } from "@/social/account/queries";
import { getAmbientPalette } from "@/server/tmdb/client";
import { DockClear } from "@/design/dock/control";

async function AccountHead({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<JSX.Element> {
  const { username } = await params;
  const { account, counts, isOwner, session } = await loadAccountPage(username);
  const light = await getAccountLight({ account, session });
  const palette = await getAmbientPalette(light);
  return (
    <>
      <AccountDock account={account} />
      <AccountHero
        account={account}
        counts={counts}
        isOwner={isOwner}
        light={light}
        palette={palette}
      />
      <div className={`${FILM_CONTAINER_CLASS} pt-8`}>
        <AccountTabs username={account.username} />
      </div>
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
      <main id="main" className={`ui-scene overflow-x-clip ${PAGE_CLASS}`}>
        <DockClear extra="2rem" />
        <Suspense fallback={<AccountHeadSkeleton />}>
          <AccountHead params={params} />
        </Suspense>
        <AccountContent>{children}</AccountContent>
      </main>
    </AccountStageRoot>
  );
}
