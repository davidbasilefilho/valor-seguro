/**
 * Abre o app na hora e sem rede. As telas do app e os arquivos com hash saem do cache; uma versão nova se instala por
 * trás e vale na próxima abertura. A capa e a entrada vêm da rede e, sem ela, do cache. `VERSION` e `FILES` são
 * preenchidos por `scripts/finish-build.ts`.
 */
const VERSION = "dev";
const FILES = [];
const CACHE = `valor-seguro-${VERSION}`;
const SHELL = "/_shell";
const SCREENS = ["/painel", "/lancamentos", "/orcamentos", "/rotulos", "/conta"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Aproveita o que a versão anterior já baixou: só o que mudou vai à rede.
      await Promise.all(
        FILES.map(async (file) => {
          const known = file.startsWith("/assets/") ? await caches.match(file) : undefined;
          const response = known ?? (await fetch(file, { cache: "no-cache" }));
          if (!response.ok) throw new Error(`${file}: ${response.status}`);
          await cache.put(file, response);
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = (await caches.keys())
        .filter((name) => name.startsWith("valor-seguro-") && name !== CACHE)
        .toSorted();
      // Uma aba aberta na versão anterior ainda pode pedir um pedaço dela.
      await Promise.all(names.slice(0, -1).map((name) => caches.delete(name)));
      await self.clients.claim();
    })()
  );
});

async function page(request) {
  const { pathname } = new URL(request.url);
  const cache = await caches.open(CACHE);
  if (SCREENS.includes(pathname)) return (await cache.match(SHELL)) ?? fetch(request);
  try {
    return await fetch(request);
  } catch {
    return (await cache.match(FILES.includes(pathname) ? pathname : SHELL)) ?? Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") event.respondWith(page(request));
  else if (FILES.includes(url.pathname))
    event.respondWith(caches.match(url.pathname).then((found) => found ?? fetch(request)));
});
