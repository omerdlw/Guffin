import { NextResponse } from "next/server";
import { z } from "zod";
import { getPublicAccount } from "@/features/account/queries";
import { route } from "@/features/auth/route";
import { profileBackdrop, profileSwatch } from "@/features/profile/model";
import { admin } from "@/infrastructure/db/client";

export const GET = route(
  { query: z.object({ username: z.string().nullish() }) },
  async ({ query }) => {
    const session = admin();
    const account = await getPublicAccount({
      session,
      username: query.username,
    });
    if (!account) return NextResponse.json(null, { status: 404 });
    const [counts] = await session.call("get_account_follow_counts", {
      p_account_id: account.id,
    });
    const open = !account.isPrivate;
    return NextResponse.json(
      {
        avatarUrl: account.avatarUrl,
        backgroundUrl: open
          ? profileSwatch(profileBackdrop(account.backgroundUrl))
          : null,
        bio: open ? account.bio : null,
        displayName: account.displayName,
        followers: counts?.followers_count ?? 0,
        following: counts?.following_count ?? 0,
        isPrivate: account.isPrivate,
        username: account.username,
      },
      { headers: { "Cache-Control": "public, max-age=60" } },
    );
  },
);
