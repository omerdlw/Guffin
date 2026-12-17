import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "guffin",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-09",
    compatibilityFlags: ["nodejs_compat"],
    domains: ["guffin.fun", "www.guffin.fun"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      // Public values
      EMAIL_FROM: bindings.text("Guffin <noreply@mail.guffin.fun>"),
      GITHUB_CLIENT_ID: bindings.text("Ov23liIOlwhPpOywTl8U"),
      GOOGLE_CLIENT_ID: bindings.text(
        "414120824522-47lvls37796amb0p1k4thms3mp6s0krt.apps.googleusercontent.com",
      ),
      MDBLIST_DEV: bindings.text("1"),
      NEXT_PUBLIC_SITE_URL: bindings.text("https://guffin.fun"),
      UPSTASH_REDIS_REST_URL: bindings.text(
        "https://enjoyed-burro-288598.upstash.io",
      ),
      // Secrets: values live in Cloudflare, never in git
      BETTER_AUTH_SECRET: bindings.secret(),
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
