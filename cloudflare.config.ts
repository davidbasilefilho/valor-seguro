import { bindings, defineConfig } from "cf/config";

import * as entrypoint from "./src/server.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "valor-seguro",
    entrypoint,
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat"],
    assets: { htmlHandling: "drop-trailing-slash" },
    observability: { enabled: true },
    env: {
      ASSETS: bindings.assets(),
      /** O mesmo valor de `PROXY_SECRET` no Convex; sem ele o login aceita chamadas diretas. */
      PROXY_SECRET: bindings.secret(),
    },
  },
});
