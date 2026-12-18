import { type CloudflareOptions, withSentry } from "@sentry/nextjs/cloudflare";
import handler from "vinext/server/fetch-handler";
import { cronRequest } from "./jobs";
import { withRequestScope } from "./scope";

interface Env {
  CRON_SECRET?: string;
  NEXT_PUBLIC_SENTRY_DSN?: string;
  NEXT_PUBLIC_SITE_URL?: string;
}

interface Context {
  passThroughOnException(): void;
  waitUntil(promise: Promise<unknown>): void;
}

const worker = {
  fetch(request: Request, env: Env, ctx: Context): Promise<Response> {
    return withRequestScope(ctx, () => handler.fetch(request, env, ctx));
  },

  async scheduled(
    controller: { cron: string },
    env: Env,
    ctx: Context,
  ): Promise<void> {
    const secret = env.CRON_SECRET?.trim();
    const site = env.NEXT_PUBLIC_SITE_URL?.trim();
    if (!secret || !site) throw new Error("CRON_SECRET or site URL missing");
    const request = cronRequest(controller.cron, site, secret);
    if (!request) throw new Error(`No job for schedule ${controller.cron}`);
    const response = await withRequestScope(ctx, () =>
      handler.fetch(request, env, ctx),
    );
    await response.text().catch(() => "");
    if (!response.ok) {
      throw new Error(
        `${new URL(request.url).pathname} answered ${response.status}`,
      );
    }
  },
};

/**
 * On Workers, `Sentry.init()` in `src/instrumentation.ts` only sets the
 * release: the server SDK starts here, around the Worker entry, so errors in
 * requests and in the scheduled jobs reach Sentry. Without a DSN it stays off.
 */
function sentryWorkerOptions(env: Env): CloudflareOptions | undefined {
  const dsn = (
    env.NEXT_PUBLIC_SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN
  )?.trim();
  if (!dsn) return undefined;
  return {
    dsn,
    environment: "production",
    sendDefaultPii: false,
    tracesSampleRate: 0.1,
  };
}

export default withSentry(sentryWorkerOptions, worker);
