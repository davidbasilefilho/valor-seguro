import startHandler from "@tanstack/react-start/server-entry";

type Env = { ASSETS: { fetch: typeof fetch }; PROXY_SECRET?: string };

/**
 * Repassa o login ao Convex pelo nosso domínio, para o cookie ser de primeira parte. O IP que vai adiante é o que o
 * Cloudflare viu, nunca o que o cliente disse; é por ele que as tentativas são limitadas.
 */
function proxyAuth(request: Request, url: URL, env: Env) {
  const target = import.meta.env.VITE_CONVEX_SITE_URL;
  const headers = new Headers();
  for (const name of ["accept", "content-type", "cookie", "origin", "referer", "user-agent"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("x-client-ip", request.headers.get("cf-connecting-ip") ?? "127.0.0.1");
  headers.set("x-better-auth-forwarded-host", url.host);
  headers.set("x-better-auth-forwarded-proto", url.protocol.slice(0, -1));
  if (env.PROXY_SECRET) headers.set("x-proxy-secret", env.PROXY_SECRET);
  return fetch(`${target}${url.pathname}${url.search}`, {
    method: request.method,
    headers,
    body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
    redirect: "manual",
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/auth/")) return proxyAuth(request, url, env);
    // Em produção só chega aqui o que não é arquivo: a casca do app mostra "não encontrado".
    if (import.meta.env.PROD) {
      const shell = await env.ASSETS.fetch(new Request(new URL("/_shell", url))).catch(() => null);
      if (shell?.ok) return new Response(shell.body, { status: 404, headers: shell.headers });
    }
    return startHandler.fetch(request);
  },
};
