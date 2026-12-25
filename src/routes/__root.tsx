import archivo from "@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2?url";
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";

import { Toaster } from "../components/ui/toaster";
import { NotFound } from "../features/not-found";
import { Texture } from "../ui/texture";

import styles from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content",
      },
      { title: "Valor Seguro" },
      {
        name: "description",
        content:
          "Saiba para onde vai o seu dinheiro: anote gastos e entradas em segundos e veja quanto ainda dá para gastar.",
      },
      { name: "theme-color", content: "#004858" },
    ],
    links: [
      { rel: "stylesheet", href: styles },
      { rel: "preload", href: archivo, as: "font", type: "font/woff2", crossOrigin: "anonymous" },
      { rel: "icon", href: "/icone.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/icone-192.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
    scripts: [{ src: "/boot.js" }],
  }),
  shellComponent: Shell,
  component: () => (
    <Toaster>
      <Outlet />
    </Toaster>
  ),
  notFoundComponent: NotFound,
});

if (import.meta.env.PROD && typeof navigator !== "undefined" && "serviceWorker" in navigator)
  // Depois de tudo carregar: guardar os arquivos não disputa rede com a primeira tela.
  window.addEventListener("load", () => void navigator.serviceWorker.register("/sw.js"));

function Shell({ children }: { children: React.ReactNode }) {
  return (
    // O `boot.js` põe a classe do tema antes de o React chegar.
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="isolate">
        <Texture className="fundo" />
        {children}
        <Scripts />
      </body>
    </html>
  );
}
