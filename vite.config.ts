import { cloudflare } from "@cloudflare/vite-plugin";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 3000 },
  resolve: { tsconfigPaths: true },
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    tanstackStart({
      // As telas do app são uma casca estática que se enche com os dados do aparelho; só a capa e a entrada têm conteúdo próprio.
      spa: { enabled: true, maskPath: "/painel" },
      pages: [{ path: "/" }, { path: "/entrar" }, { path: "/criar-conta" }],
      prerender: { enabled: true, crawlLinks: false, autoStaticPathsDiscovery: false },
    }),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
});
