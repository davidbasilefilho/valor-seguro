/** Depois do `vite build`: lista o que o app guarda para abrir sem rede e escreve os cabeçalhos de cada resposta. */
import { join } from "node:path";

import { Glob } from "bun";
import { loadEnv } from "vite";

const out = ".cloudflare/output/v1/workers/default/assets";
const read = (file: string) => Bun.file(join(out, file)).text();
const files = [...new Glob("**/*").scanSync(out)].filter((file) => !file.endsWith(".map")).toSorted();
const pages = files.filter((file) => file.endsWith(".html"));

const env = loadEnv("production", ".", "VITE_");
const convex = env.VITE_CONVEX_URL && new URL(env.VITE_CONVEX_URL);
if (!convex) throw new Error("Defina VITE_CONVEX_URL e VITE_CONVEX_SITE_URL antes do build.");

/** Os pedaços que a primeira tela usa, para o navegador pedir todos de uma vez em vez de descobrir um a um. */
async function importsOf(file: string, found = new Set<string>()) {
  if (found.has(file)) return found;
  found.add(file);
  const source = await read(`assets/${file}`);
  // Só os `import` do topo; os `import()` ficam para quando forem usados.
  for (const [, name] of source.matchAll(/(?:from|import)\s*["']\.\/([^"']+\.js)["']/g)) await importsOf(name!, found);
  return found;
}

const shellFile = "_shell.html";
const shell = await read(shellFile);
const first = new Set<string>();
for (const file of files) {
  const name = /^assets\/((?:_app|_app\.painel|current)-[\w-]+\.js)$/.exec(file)?.[1];
  if (name) await importsOf(name, first);
}
const preloads = [...first]
  .filter((name) => !shell.includes(name))
  .map((name) => `<link rel="modulepreload" href="/assets/${name}"/>`)
  .join("");
await Bun.write(join(out, shellFile), shell.replace("</head>", `${preloads}</head>`));

const scripts = new Set<string>();
for (const page of pages)
  for (const [, body] of (await read(page)).matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g))
    scripts.add(`'sha256-${new Bun.CryptoHasher("sha256").update(body!).digest("base64")}'`);

const policy = [
  "default-src 'none'",
  `script-src 'self' ${[...scripts].join(" ")}`,
  // As larguras das barras e as posições dos menus são estilos inline.
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data:",
  `connect-src 'self' ${convex.origin} ${convex.origin.replace(/^http/, "ws")}`,
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const headers = {
  "/*": {
    "Content-Security-Policy": policy,
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy": "camera=(), geolocation=(), microphone=(), payment=()",
    "Cross-Origin-Opener-Policy": "same-origin",
  },
  "/assets/*": { "Cache-Control": "public, max-age=31536000, immutable" },
};
await Bun.write(
  join(out, "_headers"),
  Object.entries(headers)
    .map(([path, values]) => [path, ...Object.entries(values).map(([name, value]) => `  ${name}: ${value}`)].join("\n"))
    .join("\n\n") + "\n"
);

// As telas do app recebem a casca direto dos arquivos, sem acordar o Worker. Fica fora de `public/` porque, durante a
// pré-renderização, a casca ainda não existe.
const redirects = [
  ...["/painel", "/lancamentos", "/orcamentos", "/rotulos", "/conta", "/nova-senha", "/entrando"].map(
    (path) => `${path} /_shell 200`
  ),
  // Endereços da versão anterior.
  "/login /entrar 301",
  "/transactions /lancamentos 301",
  "/budgets /orcamentos 301",
  "/tags /rotulos 301",
  "/about / 301",
];
await Bun.write(join(out, "_redirects"), `${redirects.join("\n")}\n`);

const urlOf = (file: string) =>
  `/${file.replace(/(^|\/)index\.html$/, "").replace(/\.html$/, "")}`.replace(/(.)\/$/, "$1");
const cached = files.filter((file) => !/^(sw\.js|_headers|_redirects)$/.test(file)).map(urlOf);
const worker = (await read("sw.js"))
  .replace('const VERSION = "dev";', `const VERSION = "${Date.now()}";`)
  .replace("const FILES = [];", `const FILES = ${JSON.stringify(cached)};`);
if (!worker.includes("/_shell") || worker.includes("FILES = [];"))
  throw new Error("O service worker não foi preenchido.");
await Bun.write(join(out, "sw.js"), worker);
console.log(
  `${cached.length} arquivos para abrir sem rede, ${scripts.size} scripts inline autorizados, ${first.size} pedaços pré-carregados.`
);
