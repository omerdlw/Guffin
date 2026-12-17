import { JSX } from "react";
import {
  cn,
  DETAIL,
  FILL,
  STUDIO,
  TILE_GRID,
  tileGridItem,
} from "@/design/tokens";
import { Heading } from "./layout";
import { DetailPart, DetailSection } from "./theme";
import { tmdbImageUrl, type LogoInk } from "@/lib/tmdb";
import { getLogoInk } from "@/server/tmdb/client";
import { companyHref, networkHref } from "@/lib/site";
import { DockLink } from "@/design/dock/link";
import { Image } from "@/design/primitives/image";

interface DetailCompany {
  id: number;
  kind?: "company" | "network";
  logoPath: string | null;
  name: string;
}

export async function DetailCompanies({
  companies,
}: {
  companies: readonly DetailCompany[];
}): Promise<JSX.Element | null> {
  const shown = companies.slice(0, COMPANY_LIMIT);
  if (shown.length === 0) return null;
  const inks = await Promise.all(
    shown.map((company) => getLogoInk(company.logoPath)),
  );

  return (
    <DetailSection className="flex w-full flex-col" cue="tiles">
      <Heading title="Companies" />
      <ul className={TILE_GRID}>
        {shown.map((company, index) => {
          const logo = tmdbImageUrl("logo", company.logoPath, "w300");
          const crisp = tmdbImageUrl("logo", company.logoPath, "w500");
          return (
            <DetailPart
              as="li"
              className={tileGridItem(index, shown.length)}
              index={index}
              key={`${company.kind ?? "company"}-${company.id}`}
              name="mark"
            >
              <DockLink
                className={cn(
                  FILL,
                  "ui-fade flex h-28 flex-col items-center justify-center rounded-card px-4 text-center",
                )}
                href={
                  company.kind === "network"
                    ? networkHref(company.id)
                    : companyHref(company.id)
                }
              >
                {logo ? (
                  <CompanyLogo
                    alt={company.name}
                    ink={inks[index] ?? "own"}
                    src={logo}
                    srcSet={crisp ? `${logo} 1x, ${crisp} 2x` : undefined}
                  />
                ) : (
                  <span className="line-clamp-2 text-footnote font-medium text-content">
                    {company.name}
                  </span>
                )}
              </DockLink>
            </DetailPart>
          );
        })}
      </ul>
    </DetailSection>
  );
}

const COMPANY_LIMIT = 8;

function CompanyLogo({
  alt,
  ink,
  src,
  srcSet,
}: {
  alt: string;
  ink: LogoInk;
  src: string;
  srcSet?: string;
}): JSX.Element {
  return (
    <Image
      alt={alt}
      className={cn(
        STUDIO.tileLogo,
        ink === "dark" && DETAIL.logoLit,
        ink === "plate" && STUDIO.logoPlate,
      )}
      fit="contain"
      layout="intrinsic"
      src={src}
      srcSet={srcSet}
      wrapperClassName={STUDIO.tileLogoBox}
    />
  );
}
