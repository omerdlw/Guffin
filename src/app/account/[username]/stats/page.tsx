import type { JSX } from "react";
import { loadAccountPage } from "@/social/account/queries";
import { currentYear, readStatsYear, YEAR_PARAM } from "@/social/stats/model";
import { getFirstStatsYear, getYearStats } from "@/social/stats/queries";
import { YearInReviewView } from "@/social/stats/view";
import type { SearchParams } from "@/lib/http";
import { accountHref } from "@/lib/site";

export default async function AccountStatsPage({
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

  const last = currentYear();
  const first = Math.min(
    last,
    await getFirstStatsYear({
      accountId: account.id,
      joined: account.createdAt,
      session,
    }),
  );
  const year = readStatsYear(query, { first, last });
  const stats = await getYearStats({
    accountId: account.id,
    firstYear: first,
    session,
    year,
  });

  const base = `${accountHref(account.username)}/stats`;
  const href = (value: number) =>
    value === last ? base : `${base}?${YEAR_PARAM}=${value}`;
  const empty = isOwner
    ? `Nothing logged in ${year} yet. Films and episodes you log show up here.`
    : `Nothing logged in ${year}`;

  return (
    <section className="flex flex-col gap-8" data-section="stats">
      <YearInReviewView
        empty={empty}
        next={year < last ? href(year + 1) : null}
        previous={year > first ? href(year - 1) : null}
        stats={stats}
      />
    </section>
  );
}
