/**
 * Conversa com o Better Auth pelo próprio domínio. São poucas rotas: `fetch` basta, sem levar a biblioteca ao
 * navegador.
 */
export type User = { id: string; name: string; email: string };

/** Erro com uma frase pronta para a tela. */
export class AuthError extends Error {}

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha não conferem.",
  USER_ALREADY_EXISTS: "Já existe uma conta com esse e-mail. Entre com a sua senha.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Já existe uma conta com esse e-mail. Entre com a sua senha.",
  INVALID_EMAIL: "Esse e-mail parece incompleto.",
  PASSWORD_TOO_SHORT: "A senha precisa de pelo menos 10 caracteres.",
  PASSWORD_TOO_LONG: "A senha passou de 128 caracteres.",
  INVALID_PASSWORD: "A senha não confere.",
  INVALID_TOKEN: "Este link já foi usado ou venceu. Peça outro.",
};

async function post<Result>(path: string, body: object): Promise<Result> {
  let response: Response;
  try {
    response = await fetch(`/api/auth/${path}`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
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
    (await post<{ user: User }>("sign-in/email", { email, password })).user,
  signUp: async (name: string, email: string, password: string) =>
    (await post<{ user: User }>("sign-up/email", { name, email, password })).user,
  signOut: () => post("sign-out", {}),
  requestReset: (email: string) => post("request-password-reset", { email, redirectTo: "/nova-senha" }),
  resetPassword: (token: string, newPassword: string) => post("reset-password", { token, newPassword }),
  deleteUser: (password: string) => post("delete-user", { password }),
};
