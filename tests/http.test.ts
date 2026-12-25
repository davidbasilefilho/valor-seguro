import { afterEach, expect, test } from "bun:test";

import { isTrusted } from "../convex/http";

const call = (path: string, secret?: string) =>
  isTrusted(
    new Request(`https://exemplo.convex.site/api/auth${path}`, { headers: secret ? { "x-proxy-secret": secret } : {} })
  );
afterEach(() => {
  delete process.env.PROXY_SECRET;
});

test("com o segredo, só o Worker fala com o login", () => {
  process.env.PROXY_SECRET = "certo";
  expect(call("/sign-in/email")).toBe(false);
  expect(call("/sign-in/email", "errado")).toBe(false);
  expect(call("/sign-in/email", "certo")).toBe(true);
  // O próprio Convex busca as chaves públicas, sem segredo.
  expect(call("/convex/jwks")).toBe(true);
});

test("sem o segredo configurado, o login continua aberto", () => expect(call("/sign-in/email")).toBe(true));
