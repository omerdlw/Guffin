import { bindings, defineConfig, defineWorker, triggers } from "cf/config";
import { CRON_JOBS } from "./worker/jobs.ts";

/** Public: the browser bundle carries it too. Read from `.env` at deploy. */
const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() || null;

export default defineConfig({
  worker: defineWorker({
    name: "guffin",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-12-09",
    compatibilityFlags: ["nodejs_compat"],
    domains: ["guffin.fun", "www.guffin.fun"],
    triggers: Object.keys(CRON_JOBS).map((schedule) =>
      triggers.scheduled({ schedule }),
    ),
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      MEDIA: bindings.r2({ name: "guffin-media" }),
      VINEXT_KV_CACHE: bindings.kv({ id: "581c911152e54804ab40cd8098279608" }),
      EMAIL_FROM: bindings.text("Guffin <noreply@mail.guffin.fun>"),
      GITHUB_CLIENT_ID: bindings.text("Ov23liIOlwhPpOywTl8U"),
      GOOGLE_CLIENT_ID: bindings.text(
        "414120824522-47lvls37796amb0p1k4thms3mp6s0krt.apps.googleusercontent.com",
      ),
      MDBLIST_DEV: bindings.text("1"),
      ...(SENTRY_DSN
        ? { NEXT_PUBLIC_SENTRY_DSN: bindings.text(SENTRY_DSN) }
        : {}),
      NEXT_PUBLIC_SITE_URL: bindings.text("https://guffin.fun"),
      UPSTASH_REDIS_REST_URL: bindings.text(
        "https://enjoyed-burro-288598.upstash.io",
      ),
      BETTER_AUTH_SECRET: bindings.secret(),
      CRON_SECRET: bindings.secret(),
      DATABASE_URL: bindings.secret(),
      GITHUB_CLIENT_SECRET: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      MDBLIST_API_KEY: bindings.secret(),
      RESEND_API_KEY: bindings.secret(),
      TMDB_READ_ACCESS_TOKEN: bindings.secret(),
      UPSTASH_REDIS_REST_TOKEN: bindings.secret(),
      HYPERDRIVE: bindings.hyperdrive({
        id: "d31583d236654ceaaac436018284ddc8",
        dev: { connectionString: process.env.DATABASE_URL },
      }),
    },
  }),
});
