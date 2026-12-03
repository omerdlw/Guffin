import { Fragment, type JSX } from "react";
import { notFound } from "next/navigation";
import { PersonPageChrome } from "@/features/person/components/chrome";
import { PersonView } from "@/features/person/components/person-view";
import { getBackdropPath, personSwatch } from "@/features/person/credits";
import { describePerson, parsePersonId } from "@/features/person/model";
import { tmdbImageUrl } from "@/infrastructure/tmdb/model";
import {
  getAmbientPalette,
  getPersonAwards,
  getPersonDetails,
} from "@/infrastructure/tmdb/server";
import { entityMetadata, SITE } from "@/shared/site";

interface PersonPageProps {
  params: Promise<{ id: string }>;
}

export const generateMetadata = entityMetadata({
  label: "Person",
  parse: parsePersonId,
  read: (id) => getPersonDetails(id),
  share: (person) => ({
    description:
      person.biography ??
      (describePerson(person) || `${person.name} on ${SITE.name}`),
    image: tmdbImageUrl("profile", person.profilePath, "h632"),
    title: person.name,
    type: "profile",
  }),
});

export default async function PersonPage({
  params,
}: PersonPageProps): Promise<JSX.Element> {
  const id = parsePersonId((await params).id);
  if (id === null) notFound();

  const result = await getPersonDetails(id);
  if (!result.success) {
    if (result.error.kind === "not_found") notFound();
    throw new Error(`Person ${id} is unavailable (${result.error.kind})`);
  }

  const awards = getPersonAwards(id).then((outcome) =>
    outcome.success ? outcome.data : null,
  );
  const palette = await getAmbientPalette(
    personSwatch(getBackdropPath(result.data), result.data.profilePath),
  );

  return (
    <Fragment key={id}>
      <PersonPageChrome palette={palette} person={result.data} />
      <PersonView awards={awards} person={result.data} />
    </Fragment>
  );
}
