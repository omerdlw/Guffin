import { Fragment, type JSX } from "react";
import { notFound } from "next/navigation";
import { CompanyView } from "@/features/company/components/company-view";
import { parseCompanyId } from "@/features/company/model";
import { readCompanyShelves } from "@/features/company/queries";
import { tmdbImageUrl } from "@/infrastructure/tmdb/model";
import { getCompany, getLogoInk } from "@/infrastructure/tmdb/server";
import { entityMetadata, SITE } from "@/shared/site";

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
