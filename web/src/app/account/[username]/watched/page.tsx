import { permanentRedirect } from "next/navigation";
import { accountHref } from "@/lib/site";

export default async function AccountWatchedPage({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<never> {
  const { username } = await params;
  permanentRedirect(`${accountHref(username)}/movies`);
}
