import { lazySurface } from "@/design";
import type { SeriesLogData } from "./series/log.surface";

export const watchProvidersSurface = lazySurface(() =>
  import("./movie/providers.surface").then((m) => m.watchProvidersSurface),
);

export const personBioSurface = lazySurface(() =>
  import("./person/bio.surface").then((m) => m.personBioSurface),
);

export const seriesLogSurface = lazySurface<{ data: SeriesLogData }>(() =>
  import("./series/log.surface").then((m) => m.seriesLogSurface),
);
