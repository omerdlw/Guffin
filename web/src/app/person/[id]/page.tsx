import { Fragment, type JSX } from "react";
import { notFound } from "next/navigation";
import { PersonPageChrome } from "@/screen/person/chrome";
import { PersonView } from "@/screen/person/view";
import {
  getBackdropPath,
  getFilms,
  getReleased,
  getSeries,
  isDirector,
  personSwatch,
} from "@/screen/person/credits";
import { describePerson, parsePersonId } from "@/screen/person/model";
import { tmdbImageUrl } from "@/lib/tmdb";
import {
  getAmbientPalette,
  getFilmLogos,
  getPersonAwards,
  getSeasonCounts,
} from "@/server/tmdb/client";
import { getPersonDetails } from "@/screen/person/queries";
import { entityMetadata, SITE } from "@/lib/site";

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
  const [palette, seasons, logos] = await Promise.all([
    getAmbientPalette(
      personSwatch(getBackdropPath(result.data), result.data.profilePath),
    ),
    getSeasonCounts(getSeries(result.data).map((show) => show.id)),
    isDirector(result.data)
      ? getFilmLogos(getReleased(getFilms(result.data)).map((film) => film.id))
      : {},
  ]);

  return (
    <Fragment key={id}>
      <PersonPageChrome palette={palette} person={result.data} />
      <PersonView
        awards={awards}
        logos={logos}
        person={result.data}
        seasons={seasons}
      />
    </Fragment>
  );
}
