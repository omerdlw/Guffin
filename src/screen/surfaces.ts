import type { SeriesLogData } from "./series/log.surface";
import { lazySurface } from "@/design/dock/define";

export const watchProvidersSurface = lazySurface(() =>
  import("./movie/providers.surface").then((m) => m.watchProvidersSurface),
);

export const seriesLogSurface = lazySurface<{ data: SeriesLogData }>(() =>
  import("./series/log.surface").then((m) => m.seriesLogSurface),
);
