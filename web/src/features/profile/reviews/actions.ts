"use server";
import "server-only";
import { z } from "zod";
import { OFFSET, oneOf, pageLoader } from "@/features/auth/server";
import { loadProfile } from "../queries";
import { REVIEW_KINDS, REVIEW_SORTS } from "./model";
import { getReviewsPage } from "./queries";

export const loadReviewsPage = pageLoader(
  z.object({
    kind: oneOf(REVIEW_KINDS, "all"),
    offset: OFFSET,
    sort: oneOf(REVIEW_SORTS, "newest"),
    username: z.string(),
  }),
  async ({ kind, offset, sort, username }) => {
    const { account, session, viewerId } = await loadProfile(username);
    return getReviewsPage({
      accountId: account.id,
      kind,
      offset,
      session,
      sort,
      viewerId,
    });
  },
);
