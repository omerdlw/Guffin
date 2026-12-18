import type { JSX } from "react";
import type { SearchParams } from "@/lib/http";
import { accountHref } from "@/lib/site";
import { ListsToolbar } from "./toolbar";
import {
  isNarrowed,
  LIBRARY_COPY,
  LIBRARY_SORTS,
  type LibraryKind,
  readSort,
  readTitleFilters,
  titleFields,
  WATCHED_SORTS,
} from "./model";
import { getLibraryFacets, getLibraryPage } from "./queries";
import { LibraryShelf } from "./shelf";
import { loadAccountPage } from "@/social/account/queries";

export async function LibraryView({
  kind,
  query,
  username,
}: {
  kind: LibraryKind;
  query: SearchParams;
  username: string;
}): Promise<JSX.Element | null> {
  const { account, isOwner, session, visible } =
    await loadAccountPage(username);
  if (!visible) return null;
  const filters = {
    ...readTitleFilters(query),
    sort: readSort(query, LIBRARY_SORTS, "added_desc"),
  };
  const shelf = { accountId: account.id, kind, session };
  const [facets, page] = await Promise.all([
    getLibraryFacets(shelf),
    getLibraryPage({ ...shelf, filters }),
  ]);
  const copy = LIBRARY_COPY[kind];
  const noun = "films";

  return (
    <section className="flex flex-col gap-8" data-section={kind}>
      {facets ? (
        <ListsToolbar
          base={`${accountHref(account.username)}/${kind === "watched" ? "movies" : kind}`}
          fields={titleFields({
            facets,
            fallback: "added_desc",
            filters,
            sort: filters.sort,
            sorts: kind === "watched" ? WATCHED_SORTS : LIBRARY_SORTS,
          })}
          label={`Search ${noun}`}
          placeholder={`Search ${noun}`}
          query={filters.query}
        />
      ) : null}
      <LibraryShelf
        empty={
          isNarrowed(filters)
            ? filters.query
              ? `No ${noun} match “${filters.query}”`
              : `No ${noun} match these filters`
            : isOwner
              ? copy.own
              : copy.empty
        }
        filters={filters}
        isOwner={isOwner}
        kind={kind}
        page={page}
        username={account.username}
      />
    </section>
  );
}
