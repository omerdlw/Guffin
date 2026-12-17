import { NextResponse } from "next/server";
import { z } from "zod";
import { getPublicAccount } from "@/social/account/queries";
import { route } from "@/server/route";
import { profileBackdrop, profileSwatch } from "@/social/account/model";
import { admin } from "@/server/db/client";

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
