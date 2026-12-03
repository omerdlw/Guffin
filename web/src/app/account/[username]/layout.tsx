import { type JSX, type ReactNode, Suspense } from "react";
import { DockClear } from "@/ui";
import { FILM_CONTAINER_CLASS, PAGE_CLASS } from "@/ui/tokens";
import { ProfileDock } from "@/features/profile/components/dock";
import { ProfileHero } from "@/features/profile/components/hero";
import { ProfileHeadSkeleton } from "@/features/profile/components/skeleton";
import { ProfileTabs } from "@/features/profile/components/tabs";
import { profileBackdrop, profileSwatch } from "@/features/profile/model";
import { ProfileStageRoot } from "@/features/profile/motion";
import { loadProfile } from "@/features/profile/queries";
import { getAmbientPalette } from "@/infrastructure/tmdb/server";

async function ProfileHead({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<JSX.Element> {
  const { username } = await params;
  const { account, counts } = await loadProfile(username);
  const palette = await getAmbientPalette(
    profileSwatch(profileBackdrop(account.backgroundUrl)),
  );
  return (
    <>
      <ProfileDock account={account} />
      <ProfileTabs username={account.username} />
      <ProfileHero account={account} counts={counts} palette={palette} />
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
    <ProfileStageRoot>
      <main
        id="main"
        className={`ui-scene overflow-x-clip ${PAGE_CLASS}`}
        data-cinematic=""
      >
        <DockClear extra="2rem" />
        <Suspense fallback={<ProfileHeadSkeleton />}>
          <ProfileHead params={params} />
        </Suspense>
        <div className={`${FILM_CONTAINER_CLASS} gap-fib-5 pt-fib-6`}>
          {children}
        </div>
      </main>
    </ProfileStageRoot>
  );
}
