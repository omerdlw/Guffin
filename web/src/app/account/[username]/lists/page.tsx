import type { JSX } from "react";
import { ListsToolbar } from "@/social/account/toolbar";
import { ListsShelf } from "@/social/lists/shelf";
import { LIST_SORTS } from "@/social/lists/model";
import { getListsPage } from "@/social/lists/queries";
import { readQuery, readSort, sortField } from "@/social/account/model";
import { loadAccountPage } from "@/social/account/queries";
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
  const sort = readSort(query, LIST_SORTS, "updated");
  const text = readQuery(query);
  const page = await getListsPage({
    accountId: account.id,
    query: text,
    session,
    sort,
  });

  if (page.items.length === 0 && !text && !isOwner) {
    return (
      <p className="py-fib-6 text-center type-body text-role-note">
        No lists yet
      </p>
    );
  }

  return (
    <section className="flex flex-col gap-fib-5" data-section="lists">
      {page.items.length > 0 || text ? (
        <ListsToolbar
          base={`${accountHref(account.username)}/lists`}
          fields={[sortField(LIST_SORTS, sort, "updated")]}
          label="Search lists"
          placeholder="Search lists"
          query={text}
        />
      ) : null}
      <ListsShelf
        empty={
          text
            ? `No lists match “${text}”`
            : "Start a list here, or from any film page"
        }
        isOwner={isOwner}
        page={page}
        query={text}
        sort={sort}
        username={account.username}
      />
    </section>
  );
}
