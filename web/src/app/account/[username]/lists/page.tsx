import type { JSX } from "react";
import { ListsToolbar } from "@/social/account/toolbar";
import { ListsShelf } from "@/social/lists/shelf";
import { LIST_SORTS } from "@/social/lists/model";
import { getListsPage } from "@/social/lists/queries";
import { readQuery, readSort, sortField } from "@/social/account/model";
import { loadAccountPage } from "@/social/account/queries";
import { MediaSegments } from "@/social/account/media-segments";
import { readMedia } from "@/social/account/series-activity";
import type { SearchParams } from "@/lib/http";
import { accountHref } from "@/lib/site";

export default async function AccountListsPage({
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
  const media = readMedia(query);
  const kind = media === "series" ? "series" : "movie";
  const root = `${accountHref(account.username)}/lists`;
  const sort = readSort(query, LIST_SORTS, "updated");
  const text = readQuery(query);
  const page = await getListsPage({
    accountId: account.id,
    kind,
    query: text,
    session,
    sort,
  });

  if (page.items.length === 0 && !text && !isOwner) {
    return (
      <section className="flex flex-col gap-fib-5" data-section="lists">
        <MediaSegments base={root} media={media} />
        <p className="py-fib-6 text-center type-body text-content-tertiary">
          No {kind === "series" ? "series " : ""}lists yet
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-fib-5" data-section="lists">
      <MediaSegments base={root} media={media} />
      {page.items.length > 0 || text ? (
        <ListsToolbar
          base={root}
          fields={[sortField(LIST_SORTS, sort, "updated")]}
          keep={kind === "series" ? { media: "series" } : undefined}
          label="Search lists"
          placeholder="Search lists"
          query={text}
        />
      ) : null}
      <ListsShelf
        empty={
          text
            ? `No lists match “${text}”`
            : kind === "series"
              ? "Start a list here, or from any series page"
              : "Start a list here, or from any film page"
        }
        isOwner={isOwner}
        key={kind}
        kind={kind}
        page={page}
        query={text}
        sort={sort}
        username={account.username}
      />
    </section>
  );
}
