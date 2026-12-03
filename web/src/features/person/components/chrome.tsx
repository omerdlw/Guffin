"use client";

import { useState } from "react";
import {
  type AmbientPalette,
  useAmbientTheme,
} from "@omerdlw/base-framework/ambient";
import { usePage } from "@omerdlw/base-framework/kernel";
import {
  useArrival,
  useDeparture,
  useNavigationPayload,
} from "@omerdlw/base-framework/navigation";
import {
  useArtworkContextMenu,
  useArtworkPath,
} from "@/features/artwork/components/artwork";
import { type PersonDetails, tmdbImageUrl } from "@/infrastructure/tmdb/model";
import { countFilms, getBackdropPath, personSwatch } from "../credits";
import { dockLine } from "../model";

export const PERSON_FALLBACK_ICON = "solar:user-bold";

export function PersonPageChrome({
  palette = null,
  person,
}: {
  palette?: AmbientPalette | null;
  person: PersonDetails;
}): null {
  const defaultBackdrop = getBackdropPath(person);
  const photoPath = useArtworkPath(
    "person",
    person.id,
    "poster",
    person.profilePath,
  );
  const backdropPath = useArtworkPath(
    "person",
    person.id,
    "backdrop",
    defaultBackdrop,
  );
  const photo = tmdbImageUrl("profile", photoPath, "w185");
  const swatch = personSwatch(backdropPath, photoPath);

  useArtworkContextMenu({
    defaults: { backdrop: defaultBackdrop, poster: person.profilePath },
    id: person.id,
    kind: "person",
  });

  const departure = useDeparture()?.href;
  const arrival = useArrival();

  usePage({
    title: person.name,
    dock: {
      description: dockLine(person, countFilms(person)) || undefined,
      icon: photo ?? PERSON_FALLBACK_ICON,
      name: `person-${person.id}`,
      targetPath: departure,
    },
  });
  const [inherited] = useState(() => arrival?.payload.palette ?? undefined);
  const { palette: lit } = useAmbientTheme({
    image: swatch,
    initialPalette: palette?.source === swatch ? palette : inherited,
  });
  useNavigationPayload("palette", lit);

  return null;
}
