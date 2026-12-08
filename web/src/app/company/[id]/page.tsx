import { Fragment, type JSX } from "react";
import { notFound } from "next/navigation";
import { CompanyView } from "@/screen/company/view";
import { parseCompanyId } from "@/screen/company/model";
import { getCompany, readCompanyShelves } from "@/screen/company/queries";
import { tmdbImageUrl } from "@/lib/tmdb";
import { getLogoInk } from "@/server/tmdb/client";
import { entityMetadata, SITE } from "@/lib/site";

interface CompanyPageProps {
  params: Promise<{ id: string }>;
}

export const generateMetadata = entityMetadata({
  label: "Company",
  parse: parseCompanyId,
  read: (id) => getCompany(id),
  share: (company) => ({
    description:
      company.description ?? `Films from ${company.name} on ${SITE.name}`,
    image: tmdbImageUrl("logo", company.logoPath, "w500"),
    title: company.name,
  }),
});

export default async function CompanyPage({
  params,
}: CompanyPageProps): Promise<JSX.Element> {
  const id = parseCompanyId((await params).id);
  if (id === null) notFound();

  const [result, opening] = await Promise.all([
    getCompany(id),
    readCompanyShelves(id),
  ]);
  if (!result.success) {
    if (result.error.kind === "not_found") notFound();
    throw new Error(`Company ${id} is unavailable (${result.error.kind})`);
  }

  return (
    <Fragment key={id}>
      <CompanyView
        company={result.data}
        ink={await getLogoInk(result.data.logoPath)}
        opening={opening}
      />
    </Fragment>
  );
}
