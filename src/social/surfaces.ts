import type { MovieLogData } from "./diary/log.surface";
import type { ListPreviewData } from "./lists/model";
import type { ReviewTarget } from "./reviews/review.surface";
import type { SafetyTarget } from "./safety/model";
import { lazySurface } from "@/design/dock/define";

export const accountBioSurface = lazySurface(() =>
  import("./account/bio.surface").then((m) => m.accountBioSurface),
);

export const accountNotificationsSurface = lazySurface(() =>
  import("./account/notifications.surface").then(
    (m) => m.accountNotificationsSurface,
  ),
);

export const accountSetupSurface = lazySurface(() =>
  import("./account/setup.surface").then((m) => m.accountSetupSurface),
);

export const accountSettingsSurface = lazySurface(() =>
  import("./account/settings.surface").then((m) => m.accountSettingsSurface),
);

export const signInSurface = lazySurface(() =>
  import("./account/auth/sign-in.surface").then((m) => m.signInSurface),
);

export const verificationSurface = lazySurface(() =>
  import("./account/auth/verification.surface").then(
    (m) => m.verificationSurface,
  ),
);

export const movieLogSurface = lazySurface<{ data: MovieLogData }>(() =>
  import("./diary/log.surface").then((m) => m.movieLogSurface),
);

export const followsSurface = lazySurface(() =>
  import("./follows/follows.surface").then((m) => m.followsSurface),
);

export const listFormSurface = lazySurface(() =>
  import("./lists/form.surface").then((m) => m.listFormSurface),
);

export const listOrderSurface = lazySurface(() =>
  import("./lists/order.surface").then((m) => m.listOrderSurface),
);

export const listPreviewSurface = lazySurface<{ data: ListPreviewData }>(() =>
  import("./lists/preview.surface").then((m) => m.listPreviewSurface),
);

export const listPickerSurface = lazySurface(() =>
  import("./lists/picker.surface").then((m) => m.listPickerSurface),
);

export const reviewEditorSurface = lazySurface(() =>
  import("./reviews/editor.surface").then((m) => m.reviewEditorSurface),
);

export const reviewSurface = lazySurface<{ target: ReviewTarget }>(() =>
  import("./reviews/review.surface").then((m) => m.reviewSurface),
);

export const safetySurface = lazySurface<{ target: SafetyTarget }>(() =>
  import("./safety/safety.surface").then((m) => m.safetySurface),
);
