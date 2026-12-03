import { lazySurface } from "@/ui";

export const followsSurface = lazySurface(() =>
  import("./follows").then((m) => m.followsSurface),
);
