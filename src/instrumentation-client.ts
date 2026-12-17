import { setReportSink } from "@omerdlw/base-framework/utils";
import {
  browserTracingIntegration,
  captureException,
  captureMessage,
  captureRouterTransitionStart,
  init,
  withScope,
} from "@sentry/nextjs";
import { sentryOptions, withSentry } from "@/server/sentry";
import { noteMove, watchFrames } from "@/lib/frame-watch";
import { watchStuckRoutes } from "@/lib/watchdog";

if (process.env.NODE_ENV === "development") {
  watchStuckRoutes();
  watchFrames();
}

init({
  ...sentryOptions(),
  integrations: [browserTracingIntegration()],
});

setReportSink(
  withSentry(
    { captureException, captureMessage, withScope },
    (scope, error, level) =>
      (level === "warn" ? console.warn : console.error)(scope, error),
  ),
);

export function onRouterTransitionStart(
  ...args: Parameters<typeof captureRouterTransitionStart>
): void {
  captureRouterTransitionStart(...args);
  if (process.env.NODE_ENV === "development") noteMove(args[0], args[1]);
}
