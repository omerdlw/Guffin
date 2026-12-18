import type { JSX } from "react";
import { notFound } from "next/navigation";
import { ListsToolbar } from "@/social/library/toolbar";
import {
  ListComments,
  ListDock,
  ListEntries,
  ListHeader,
} from "@/social/lists/detail";
import { ENTRY_SORTS, LIST_KINDS } from "@/social/lists/model";
import {
  getListComments,
  getListDetail,
  getListEntries,
  getListFacets,
} from "@/social/lists/queries";
import {
  isNarrowed,
  readSort,
  readTitleFilters,
  titleFields,
} from "@/social/library/model";
import { loadAccountPage } from "@/social/account/queries";
import type { SearchParams } from "@/lib/http";
import { listHref } from "@/lib/site";

export default async function AccountListPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; username: string }>;
  searchParams: Promise<SearchParams>;
}): Promise<JSX.Element | null> {
  const [{ slug, username }, search] = await Promise.all([
    params,
    searchParams,
  ]);
  const filters = {
    ...readTitleFilters(search),
    sort: readSort(search, ENTRY_SORTS, "position"),
  };
  const text = filters.query;
  const { account, isOwner, session, viewerId, visible } =
    await loadAccountPage(username);
  if (!visible) return null;
  let handle: string;
  try {
    handle = decodeURIComponent(slug);
  } catch {
    notFound();
  }
  const list = await getListDetail({
    accountId: account.id,
    session,
    slug: handle,
    viewerId,
  });
  if (!list) notFound();
  const [entries, facets, { comments, own }] = await Promise.all([
    getListEntries({ filters, listId: list.id, session }),
    getListFacets({ listId: list.id, session }),
    getListComments({ listId: list.id, session, viewerId }),
  ]);
  const narrowed = isNarrowed(filters);

  const noun = LIST_KINDS[list.kind].nouns;

  return (
    <section className="flex flex-col gap-14" data-section="list">
      <ListDock
        comment={own}
        isOwner={isOwner}
        list={list}
        owner={{ displayName: account.displayName, id: account.id }}
        signedIn={viewerId !== null}
        username={account.username}
      />
      <ListHeader list={list} username={account.username} />
      <div className="flex flex-col gap-8">
        {list.itemsCount > 0 ? (
          <ListsToolbar
            base={listHref(account.username, list.slug)}
            fields={titleFields({
              facets,
              fallback: "position",
              filters,
              sort: filters.sort,
              sorts: ENTRY_SORTS,
            })}
            label={`Search ${list.title}`}
            placeholder="Search this list"
            query={text}
          />
        ) : null}
        <ListEntries
          empty={
            narrowed
              ? text
                ? `No ${noun} match “${text}”`
                : `No ${noun} match these filters`
              : isOwner
                ? LIST_KINDS[list.kind].emptyHint
                : "This list is empty"
          }
          filters={filters}
          list={list}
          page={entries}
        />
      </div>
      <ListComments
        comments={comments}
        list={list}
        total={Math.max(list.reviewsCount, comments.length)}
        viewerId={viewerId}
      />
    </section>
  );
}
