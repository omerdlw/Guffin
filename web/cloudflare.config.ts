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
      HYPERDRIVE: bindings.hyperdrive({
        id: "d31583d236654ceaaac436018284ddc8",
        dev: { connectionString: process.env.DATABASE_URL },
      }),
    },
  }),
});
