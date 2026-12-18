import handler from "vinext/server/fetch-handler";
import { cronRequest } from "./jobs";
import { withRequestScope } from "./scope";

interface Env {
  CRON_SECRET?: string;
  NEXT_PUBLIC_SITE_URL?: string;
}

interface Context {
  passThroughOnException(): void;
  waitUntil(promise: Promise<unknown>): void;
}

export default {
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
