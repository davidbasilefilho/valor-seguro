/**
 * Conversa com o Better Auth pelo próprio domínio. São poucas rotas: `fetch` basta, sem levar a biblioteca ao
 * navegador.
 */
export type User = { id: string; name: string; email: string };

/** Erro com uma frase pronta para a tela. */
export class AuthError extends Error {}

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha não conferem.",
  USER_ALREADY_EXISTS: "Já existe uma conta com esse e-mail. Entre nela em vez de criar outra.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Já existe uma conta com esse e-mail. Entre nela em vez de criar outra.",
  INVALID_EMAIL: "Esse e-mail parece incompleto.",
  PASSWORD_TOO_SHORT: "A senha precisa de pelo menos 10 caracteres.",
  PASSWORD_TOO_LONG: "A senha passou de 128 caracteres.",
  INVALID_PASSWORD: "A senha não confere.",
  SESSION_EXPIRED: "Faz mais de um dia que você entrou. Por segurança, saia, entre de novo e tente outra vez.",
  PROVIDER_NOT_FOUND: "Entrar com o Google ainda não está ligado aqui.",
  INVALID_TOKEN: "Este link já foi usado ou venceu. Peça outro.",
};

/** O que o Google ou o servidor respondem quando a entrada não acontece. */
const GOOGLE_MESSAGES: Record<string, string> = {
  account_not_linked: "Já existe uma conta com esse e-mail, criada com senha. Entre com a senha dela.",
  access_denied: "Você saiu do Google antes de escolher uma conta.",
};
export const googleProblem = (code: string) =>
  GOOGLE_MESSAGES[code] ?? "O Google não confirmou a entrada. Tente de novo.";

async function call<Result>(path: string, body?: object): Promise<Result> {
  let response: Response;
  try {
    response = await fetch(`/api/auth/${path}`, {
      credentials: "same-origin",
      ...(body && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new AuthError("Sem conexão. Confira a internet e tente de novo.");
  }
  const data = (await response.json().catch(() => null)) as (Result & { code?: string }) | null;
  if (response.ok) return data as Result;
  if (response.status === 429) throw new AuthError("Muitas tentativas seguidas. Espere um minuto e tente de novo.");
  throw new AuthError(MESSAGES[data?.code ?? ""] ?? "Algo falhou do nosso lado. Tente de novo em instantes.");
}

export const auth = {
  signIn: async (email: string, password: string) =>
    (await call<{ user: User }>("sign-in/email", { email, password })).user,
  signUp: async (name: string, email: string, password: string) =>
    (await call<{ user: User }>("sign-up/email", { name, email, password })).user,
  /** O endereço do Google onde a pessoa escolhe a conta. */
  googleUrl: async () =>
    (
      await call<{ url: string }>("sign-in/social", {
        provider: "google",
        disableRedirect: true,
        callbackURL: "/entrando",
        newUserCallbackURL: "/entrando?novo=1",
        errorCallbackURL: "/entrando",
      })
    ).url,
  currentUser: async () => (await call<{ user: User } | null>("get-session"))?.user ?? null,
  hasPassword: async () =>
    (await call<{ providerId: string }[]>("list-accounts")).some(({ providerId }) => providerId === "credential"),
  signOut: () => call("sign-out", {}),
  requestReset: (email: string) => call("request-password-reset", { email, redirectTo: "/nova-senha" }),
  resetPassword: (token: string, newPassword: string) => call("reset-password", { token, newPassword }),
  /** Uma conta do Google não tem senha: o servidor aceita se a pessoa entrou há menos de um dia. */
  deleteUser: (password?: string) => call("delete-user", { password }),
};

export type AuthOptions = { passwordReset: boolean; google: boolean };

/** O que este deployment oferece, pela API HTTP do Convex, sem baixar o cliente inteiro. `null` se não deu para saber. */
export async function loadOptions(): Promise<AuthOptions | null> {
  try {
    const response = await fetch(`${import.meta.env.VITE_CONVEX_URL}/api/query`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: "auth:options", args: {}, format: "json" }),
    });
    return ((await response.json()) as { value?: AuthOptions }).value ?? null;
  } catch {
    return null;
  }
}
