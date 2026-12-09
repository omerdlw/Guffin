import type { JSX } from "react";
import { DiaryMonthView } from "@/social/diary/months";
import { DIARY_PARAM, readDiaryMonth, shiftMonth } from "@/social/diary/model";
import { getDiaryMonth } from "@/social/diary/queries";
import { loadAccountPage } from "@/social/account/queries";
import { MediaSegments } from "@/social/account/media-segments";
import { readMedia, SeriesDiaryList } from "@/social/account/series-activity";
import type { SearchParams } from "@/lib/http";
import { accountHref } from "@/lib/site";

export default async function AccountDiaryPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<SearchParams>;
}): Promise<JSX.Element | null> {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  const { account, isOwner, session, visible } =
    await loadAccountPage(username);
  if (!visible) return null;
  const root = `${accountHref(account.username)}/diary`;
  if (readMedia(query) === "series") {
    return (
      <section className="flex flex-col gap-fib-5" data-section="diary">
        <MediaSegments base={root} media="series" />
        <SeriesDiaryList
          accountId={account.id}
          isOwner={isOwner}
          session={session}
        />
      </section>
    );
  }
  const diary = await getDiaryMonth({
    accountId: account.id,
    month: readDiaryMonth(query),
    session,
  });

  const base = `${accountHref(account.username)}/diary`;
  const href = (month: string) => `${base}?${DIARY_PARAM}=${month}`;
  const joined = account.createdAt.slice(0, 7);
  const earliest = diary.first && diary.first < joined ? diary.first : joined;
  const thisMonth = new Date().toISOString().slice(0, 7);
  const latest = diary.last && diary.last > thisMonth ? diary.last : thisMonth;
  const previous =
    diary.month > earliest ? href(shiftMonth(diary.month, -1)) : null;
  const next = diary.month < latest ? href(shiftMonth(diary.month, 1)) : null;

  const empty = diary.first
    ? "Nothing logged this month"
    : isOwner
      ? "Log a film from its page to start your diary"
      : "Nothing in the diary yet";

  return (
    <section className="flex flex-col gap-fib-5" data-section="diary">
      <MediaSegments base={root} media="movies" />
      <DiaryMonthView
        empty={empty}
        entries={diary.entries}
        isOwner={isOwner}
        month={diary.month}
        next={next}
        previous={previous}
        username={account.username}
      />
    </section>
  );
}
