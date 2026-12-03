import { lazySurface } from "@/ui";

export const watchProvidersSurface = lazySurface(() =>
  import("./watch-providers").then((m) => m.watchProvidersSurface),
);
