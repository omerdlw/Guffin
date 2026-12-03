import { lazySurface } from "@/ui";
import type { MovieLogData } from "./log";
import type { ReviewTarget } from "./review";

export const reviewEditorSurface = lazySurface(() =>
  import("./editor").then((m) => m.reviewEditorSurface),
);

export const reviewSurface = lazySurface<{ target: ReviewTarget }>(() =>
  import("./review").then((m) => m.reviewSurface),
);

export const movieLogSurface = lazySurface<{ data: MovieLogData }>(() =>
  import("./log").then((m) => m.movieLogSurface),
);
