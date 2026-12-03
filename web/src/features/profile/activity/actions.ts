"use server";
import "server-only";
import { z } from "zod";
import { OFFSET, oneOf, pageLoader } from "@/features/auth/server";
import { loadProfile } from "../queries";
import { ACTIVITY_GROUPS } from "./model";
import { getActivityPage } from "./queries";

export const loadActivityPage = pageLoader(
  z.object({
    group: oneOf(ACTIVITY_GROUPS, "all"),
    offset: OFFSET,
    username: z.string(),
  }),
  async ({ group, offset, username }) => {
    const { account, session } = await loadProfile(username);
    return getActivityPage({ account, group, offset, session });
  },
);
