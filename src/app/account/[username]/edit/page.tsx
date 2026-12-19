import type { JSX } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountEdit } from "@/social/account/edit";
import { loadAccountPage } from "@/social/account/queries";
import { accountHref } from "@/lib/site";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Edit profile",
};

export default async function AccountEditPage({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<JSX.Element> {
  const { username } = await params;
  const { account, isOwner } = await loadAccountPage(username);
  if (!isOwner) redirect(accountHref(account.username));
  return <AccountEdit />;
}
