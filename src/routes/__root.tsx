import archivo from "@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2?url";
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";

import { NotFound } from "../features/not-found";
import { Toaster } from "../ui/toaster";

import styles from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Valor Seguro" },
      {
        name: "description",
        content: "Anote gastos e entradas numa frase. Abre na hora, funciona sem internet e não pede conta.",
      },
      { name: "theme-color", content: "#0d1a21", media: "(prefers-color-scheme: dark)" },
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
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
