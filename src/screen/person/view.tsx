import { type JSX, Suspense } from "react";
import {
  cn,
  FILM_CONTAINER_CLASS,
  PAGE_CLASS,
  pageBodyClass,
  TONE,
  VIEW_CLASS,
} from "@/design/tokens";
import { SeenProvider } from "@/social/diary/hooks";
import { AwardsView } from "@/screen/detail/awards";
import { type AwardsLook } from "@/screen/detail/awards";
import { hasAwards } from "@/screen/detail/awards-data";
import type { Awards, PersonDetails } from "@/lib/tmdb";
import { pluralize } from "@/lib/format";
import {
  getBackdropPath,
  getChapters,
  getFilms,
  getGalleryImages,
  getReleased,
  getSeries,
  getSignature,
  getSocialLinks,
  isDirector,
} from "./credits";
import { departmentRole, getLifeFacts, SIGNATURE_COUNT } from "./model";
import { PersonPart, PersonSection, PersonStage } from "./theme";
import { PersonCover } from "./cover";
import {
  PersonBackdrop,
  type FilmLogos,
  PersonBiography,
  PersonChapters,
  PersonFilmography,
  PersonHeading,
  PersonSeriesRow,
  PersonSheet,
  PersonSignature,
} from "./sections";
import { PersonStrip } from "./strip";
import { DockClear } from "@/design/dock/control";

const STRIP_MIN_FILMS = 4;

const SHEET_MIN_PORTRAITS = 3;

export function PersonView({
  awards,
  logos = {},
  person,
  seasons = {},
}: {
  awards: Promise<Awards | null>;
  logos?: FilmLogos;
  person: PersonDetails;
  seasons?: Readonly<Record<number, number>>;
}): JSX.Element {
  const films = getFilms(person);
  const released = getReleased(films);
  const chapters = getChapters(films);
  const signature = getSignature(person);
  const series = getSeries(person);
  const portraits = getGalleryImages(person);
  const director = isDirector(person);
  const upcoming = chapters.filter((chapter) => chapter.key === "next");
  const first = released[0]?.year ?? null;
  const died = person.deathday ? Number(person.deathday.slice(0, 4)) : null;
  const latest = released[released.length - 1]?.year ?? null;
  const last =
    latest !== null && died !== null ? Math.min(latest, died) : latest;
  const backdrop = getBackdropPath(person);

  return (
    <PersonStage>
      <SeenProvider ids={released.map((film) => film.id)}>
        <main
          className={`person-page ui-scene overflow-x-clip ${PAGE_CLASS}`}
          data-cinematic=""
          id="main"
        >
          <DockClear extra="2rem" />
          <div className={FILM_CONTAINER_CLASS}>
            {backdrop ? (
              <PersonBackdrop fallback={backdrop} person={person} />
            ) : null}
            <div className={pageBodyClass(Boolean(backdrop), true)}>
              <PersonCover
                awards={awards}
                facts={getLifeFacts(person)}
                films={released.length}
                links={getSocialLinks(person.externalIds)}
                person={person}
                role={departmentRole(person.knownForDepartment)}
                seenTotal={released.length}
                span={first !== null && last !== null ? { first, last } : null}
              />

              {released.length >= STRIP_MIN_FILMS ? (
                <PersonStrip films={released} />
              ) : null}

              <div className={VIEW_CLASS}>
                {signature.length === SIGNATURE_COUNT ? (
                  <PersonSignature films={signature} />
                ) : null}
                {person.biography?.trim() ? (
                  <PersonBiography
                    aliases={person.alsoKnownAs}
                    biography={person.biography}
                  />
                ) : null}
                {director ? (
                  <>
                    {released.length > 0 ? (
                      <PersonFilmography films={released} logos={logos} />
                    ) : null}
                    <PersonChapters chapters={upcoming} />
                  </>
                ) : chapters.length > 0 ? (
                  <PersonChapters chapters={chapters} />
                ) : null}
                {series.length > 0 ? (
                  <PersonSeriesRow seasons={seasons} series={series} />
                ) : null}
                {portraits.length >= SHEET_MIN_PORTRAITS ? (
                  <PersonSheet name={person.name} portraits={portraits} />
                ) : null}
                <Suspense fallback={null}>
                  <PersonHonours awards={awards} />
                </Suspense>
              </div>
            </div>
          </div>
        </main>
      </SeenProvider>
    </PersonStage>
  );
}

const LOOK: AwardsLook = {
  button: "rounded-full",
  poster: "rounded-thumb",
  shape: "pill",
};

async function PersonHonours({
  awards,
}: {
  awards: Promise<Awards | null>;
}): Promise<JSX.Element | null> {
  const resolved = await awards;
  if (!hasAwards(resolved)) return null;
  const nominations = resolved.wins + resolved.nominations;

  return (
    <PersonSection className="flex w-full flex-col" cue="honours">
      <PersonHeading
        aside={
          <PersonPart
            className={cn(TONE.label, "flex gap-3 text-content-tertiary")}
            name="tally"
          >
            {resolved.wins > 0 ? (
              <span className="text-accent">
                {pluralize(resolved.wins, "win")}
              </span>
            ) : null}
            <span>{pluralize(nominations, "nomination")}</span>
          </PersonPart>
        }
        title="Awards"
      />
      <PersonPart name="awards">
        <AwardsView
          awards={resolved}
          groupings={["board", "organizations", "timeline"]}
          look={LOOK}
          summary={false}
        />
      </PersonPart>
    </PersonSection>
  );
}
