import handler from "vinext/server/fetch-handler";
import { cronRequest } from "./jobs";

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
    return handler.fetch(request, env, ctx);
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
    const response = await handler.fetch(request, env, ctx);
    if (!response.ok) {
      throw new Error(
        `${new URL(request.url).pathname} answered ${response.status}`,
      );
    }
  },
};
