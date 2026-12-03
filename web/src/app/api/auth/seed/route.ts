import { NextResponse } from "next/server";
import { z } from "zod";
import { isSeedLoginEnabled } from "@/features/auth/model";
import { route } from "@/features/auth/route";
import { signInSeedAccount } from "@/features/auth/server";

export const POST = route(
  {
    body: z.object({ email: z.unknown() }),
    limit: { perMinute: 20, scope: "seed-login" },
  },
  async ({ body }) => {
    if (!isSeedLoginEnabled()) return new NextResponse(null, { status: 404 });
    return { userId: await signInSeedAccount(body.email) };
  },
);
