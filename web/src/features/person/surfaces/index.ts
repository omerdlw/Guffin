import { lazySurface } from "@/ui";

export const personBioSurface = lazySurface(() =>
  import("./bio").then((m) => m.personBioSurface),
);
