import type { JSX } from "react";
import { loadAccountPage } from "@/social/account/queries";
import {
  ReviewsFilters,
  ReviewsList,
  ReviewsSummary,
} from "@/social/reviews/feed";
import {
  readReviewKind,
  readReviewSort,
  REVIEW_KINDS,
} from "@/social/reviews/model";
import { getReviewsPage, getReviewSummary } from "@/social/reviews/queries";
import { MediaSegments } from "@/social/account/media-segments";
import { readMedia, SeriesReviewsList } from "@/social/account/series-activity";
import type { SearchParams } from "@/lib/http";
import { accountHref } from "@/lib/site";

export default async function AccountReviewsPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<SearchParams>;
}): Promise<JSX.Element | null> {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  const { account, isOwner, session, viewerId, visible } =
    await loadAccountPage(username);
  if (!visible) return null;
  const base = `${accountHref(account.username)}/reviews`;
  if (readMedia(query) === "series") {
    return (
      <section className="flex flex-col gap-fib-5" data-section="reviews">
        <MediaSegments base={base} media="series" />
        <SeriesReviewsList
          accountId={account.id}
          isOwner={isOwner}
          session={session}
        />
      </section>
    );
  }
  const kind = readReviewKind(query);
  const sort = readReviewSort(query);
  const [summary, page] = await Promise.all([
    getReviewSummary({ accountId: account.id, session }),
    getReviewsPage({
      accountId: account.id,
      kind,
      session,
      sort,
      viewerId,
    }),
  ]);

  if (summary.rated + summary.written === 0) {
    return (
      <section className="flex flex-col gap-fib-5" data-section="reviews">
        <MediaSegments base={base} media="movies" />
        <p className="py-fib-6 text-center text-body text-content-tertiary">
          {isOwner
            ? "Rate or review a title from its page and it shows up here"
            : "No reviews yet"}
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-fib-5" data-section="reviews">
      <MediaSegments base={base} media="movies" />
      <ReviewsSummary summary={summary} />
      <ReviewsFilters base={base} kind={kind} sort={sort} />
      {page.items.length > 0 ? (
        <ReviewsList
          isOwner={isOwner}
          kind={kind}
          page={page}
          signedIn={viewerId !== null}
          sort={sort}
          username={account.username}
        />
      ) : (
        <p className="py-fib-6 text-center text-body text-content-tertiary">
          No {REVIEW_KINDS[kind].toLowerCase()} yet
        </p>
      )}
    </section>
  );
}
