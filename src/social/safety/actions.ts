"use server";
import "server-only";
import { revalidatePath } from "next/cache";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { ID, readAction, writeAction } from "@/server/action";
import type { Session } from "@/server/db/client";
import {
  accountBlocks,
  accountMutes,
  accountReports,
  accounts,
  lists,
  reviews,
} from "@/server/db/schema";
import { type ActionResult, BAD_REQUEST, fail, ok } from "@/lib/result";
import { accountHref } from "@/lib/site";
import { toPerson } from "@/social/follows/model";
import {
  REPORT_DETAILS_MAX,
  REPORT_REASONS,
  type ReportReason,
  type SafetyPeople,
  type SafetyState,
} from "./model";

const PEOPLE_LIMIT = 200;

const TARGET = [ID, z.boolean(), z.string().optional()] as const;

const REPORT = z.object({
  details: z.string().trim().max(REPORT_DETAILS_MAX).catch(""),
  listId: ID.nullish(),
  reason: z.enum(Object.keys(REPORT_REASONS) as [ReportReason]),
  reviewId: ID.nullish(),
});

function revalidateAccount(username?: string): void {
  if (username) revalidatePath(accountHref(username));
  revalidatePath("/account");
}

export const getSafetyStateAction = readAction(
  {
    fallback: "Couldn't load this account's settings. Please try again",
    input: [ID],
    name: "Safety state read",
  },
  async ([accountId], { session, userId }): Promise<ActionResult<SafetyState>> => {
    if (!userId || accountId === userId)
      return ok({ blocked: false, muted: false });
    const [blocked, muted] = await Promise.all([
      session.db
        .select({ id: accountBlocks.blockedId })
        .from(accountBlocks)
        .where(
          and(
            eq(accountBlocks.blockerId, userId),
            eq(accountBlocks.blockedId, accountId),
          ),
        )
        .limit(1),
      session.db
        .select({ id: accountMutes.mutedId })
        .from(accountMutes)
        .where(
          and(eq(accountMutes.muterId, userId), eq(accountMutes.mutedId, accountId)),
        )
        .limit(1),
    ]);
    return ok({ blocked: blocked.length > 0, muted: muted.length > 0 });
  },
);

export const setBlockAction = writeAction(
  {
    fallback: "Couldn't change this block. Please try again",
    input: TARGET,
    name: "Block",
    scope: "safety-change",
  },
  async (
    [accountId, blocked, username],
    { session, userId },
  ): Promise<ActionResult<{ blocked: boolean }>> => {
    if (accountId === userId) return fail(BAD_REQUEST);
    if (blocked) {
      await session.db
        .insert(accountBlocks)
        .values({ blockedId: accountId, blockerId: userId })
        .onConflictDoNothing();
    } else {
      await session.db
        .delete(accountBlocks)
        .where(
          and(
            eq(accountBlocks.blockerId, userId),
            eq(accountBlocks.blockedId, accountId),
          ),
        );
    }
    revalidateAccount(username);
    return ok({ blocked });
  },
);

export const setMuteAction = writeAction(
  {
    fallback: "Couldn't change this mute. Please try again",
    input: TARGET,
    name: "Mute",
    scope: "safety-change",
  },
  async (
    [accountId, muted, username],
    { session, userId },
  ): Promise<ActionResult<{ muted: boolean }>> => {
    if (accountId === userId) return fail(BAD_REQUEST);
    if (muted) {
      await session.db
        .insert(accountMutes)
        .values({ mutedId: accountId, muterId: userId })
        .onConflictDoNothing();
    } else {
      await session.db
        .delete(accountMutes)
        .where(
          and(eq(accountMutes.muterId, userId), eq(accountMutes.mutedId, accountId)),
        );
    }
    revalidateAccount(username);
    return ok({ muted });
  },
);

async function ownsSubject(
  session: Session,
  accountId: string,
  report: z.output<typeof REPORT>,
): Promise<boolean> {
  if (report.reviewId) {
    const [row] = await session.db
      .select({ accountId: reviews.accountId })
      .from(reviews)
      .where(eq(reviews.id, report.reviewId))
      .limit(1);
    if (row?.accountId !== accountId) return false;
  }
  if (report.listId) {
    const [row] = await session.db
      .select({ accountId: lists.accountId })
      .from(lists)
      .where(eq(lists.id, report.listId))
      .limit(1);
    if (row?.accountId !== accountId) return false;
  }
  return true;
}

export const reportAction = writeAction(
  {
    fallback: "Couldn't send your report. Please try again",
    input: [ID, REPORT],
    name: "Report",
    perMinute: 10,
    scope: "safety-report",
  },
  async ([accountId, report], { session, userId }): Promise<ActionResult> => {
    if (accountId === userId) return fail(BAD_REQUEST);
    if (!(await ownsSubject(session, accountId, report)))
      return fail("That post is no longer there");

    const reviewId = report.reviewId ?? null;
    const listId = report.listId ?? null;
    const [open] = await session.db
      .select({ id: accountReports.id })
      .from(accountReports)
      .where(
        and(
          eq(accountReports.reporterId, userId),
          eq(accountReports.accountId, accountId),
          eq(accountReports.status, "open"),
          reviewId
            ? eq(accountReports.reviewId, reviewId)
            : isNull(accountReports.reviewId),
          listId ? eq(accountReports.listId, listId) : isNull(accountReports.listId),
        ),
      )
      .limit(1);
    if (open) return ok();

    await session.db.insert(accountReports).values({
      accountId,
      details: report.details,
      listId,
      reason: report.reason,
      reporterId: userId,
      reviewId,
    });
    return ok();
  },
);

const PERSON = {
  account_id: accounts.id,
  avatar_url: accounts.avatarUrl,
  display_name: accounts.displayName,
  username: accounts.username,
};

export const getSafetyPeopleAction = readAction(
  {
    fallback: "Couldn't load the accounts you blocked or muted",
    input: [],
    name: "Safety people read",
  },
  async (_, { session, userId }): Promise<ActionResult<SafetyPeople>> => {
    if (!userId) return ok({ blocked: [], muted: [] });
    const [blocked, muted] = await Promise.all([
      session.db
        .select(PERSON)
        .from(accountBlocks)
        .innerJoin(accounts, eq(accounts.id, accountBlocks.blockedId))
        .where(eq(accountBlocks.blockerId, userId))
        .orderBy(desc(accountBlocks.createdAt))
        .limit(PEOPLE_LIMIT),
      session.db
        .select(PERSON)
        .from(accountMutes)
        .innerJoin(accounts, eq(accounts.id, accountMutes.mutedId))
        .where(eq(accountMutes.muterId, userId))
        .orderBy(desc(accountMutes.createdAt))
        .limit(PEOPLE_LIMIT),
    ]);
    const people = (rows: typeof blocked) =>
      rows.flatMap((row) =>
        row.username ? [toPerson({ ...row, username: row.username })] : [],
      );
    return ok({ blocked: people(blocked), muted: people(muted) });
  },
);
