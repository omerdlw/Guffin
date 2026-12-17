import { Fragment, type JSX } from "react";
import { notFound } from "next/navigation";
import { CompanyView } from "@/screen/company/view";
import { parseCompanyId } from "@/screen/company/model";
import { getNetwork, readCompanyShelves } from "@/screen/company/queries";
import { tmdbImageUrl } from "@/lib/tmdb";
import { getLogoInk } from "@/server/tmdb/client";
import { entityMetadata, SITE } from "@/lib/site";

interface NetworkPageProps {
  params: Promise<{ id: string }>;
}

export const generateMetadata = entityMetadata({
  label: "Network",
  parse: parseCompanyId,
  read: (id) => getNetwork(id),
  share: (network) => ({
    description: `Series from ${network.name} on ${SITE.name}`,
    image: tmdbImageUrl("logo", network.logoPath, "w500"),
    title: network.name,
  }),
});

export default async function NetworkPage({
  params,
}: NetworkPageProps): Promise<JSX.Element> {
  const id = parseCompanyId((await params).id);
  if (id === null) notFound();

  const [result, opening] = await Promise.all([
    getNetwork(id),
    readCompanyShelves(id, "network"),
  ]);
  if (!result.success) {
    if (result.error.kind === "not_found") notFound();
    throw new Error(`Network ${id} is unavailable (${result.error.kind})`);
  }

  return (
    <Fragment key={`network-${id}`}>
      <CompanyView
        company={result.data}
        ink={await getLogoInk(result.data.logoPath)}
        kind="network"
        opening={opening}
      />
    </Fragment>
  );
}
