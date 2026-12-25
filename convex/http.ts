import { httpRouter } from "convex/server";

import { authComponent, createAuth } from "./auth";

/** O próprio Convex busca as chaves públicas daqui, sem passar pelo Worker. */
const PUBLIC = /\/convex\/(jwks|\.well-known\/openid-configuration)$/;

/**
 * Com `PROXY_SECRET` definido, só o Worker fala com o login. Sem isso, quem chamasse o Convex direto escolheria o
 * próprio IP e escaparia do limite de tentativas.
 */
export function isTrusted(request: Request) {
  const secret = process.env.PROXY_SECRET;
  return !secret || PUBLIC.test(new URL(request.url).pathname) || request.headers.get("x-proxy-secret") === secret;
}

const http = httpRouter();
authComponent.registerRoutes(http, (ctx) => {
  const auth = createAuth(ctx);
  return {
    ...auth,
    handler: async (request: Request) =>
      isTrusted(request) ? auth.handler(request) : new Response(null, { status: 403 }),
  };
});

export default http;
