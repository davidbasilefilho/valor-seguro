import { createStore } from "@tanstack/react-store";

/**
 * Quem usa o app neste aparelho. Fica no `localStorage`, lido de forma síncrona, para o app abrir os dados certos antes
 * de falar com o servidor. Não é prova de identidade: quem autoriza é o cookie, conferido no Convex.
 */
export type Session = { kind: "guest"; id: string } | { kind: "user"; id: string; name: string; email: string };

const KEY = "vs:sessao";

function read(): Session | null {
  try {
    const value: unknown = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "null");
    if (typeof value !== "object" || value === null) return null;
    const { kind, id, name, email } = value as Record<string, unknown>;
    if (typeof id !== "string" || !/^[\w-]+$/.test(id)) return null;
    if (kind === "guest") return { kind, id };
    return kind === "user" && typeof name === "string" && typeof email === "string" ? { kind, id, name, email } : null;
  } catch {
    return null;
  }
}

export const sessionStore = createStore<Session | null>(read());

export function setSession(session: Session | null) {
  try {
    if (session) localStorage.setItem(KEY, JSON.stringify(session));
    else localStorage.removeItem(KEY);
  } catch {
    // Sem armazenamento a sessão dura enquanto a aba durar.
  }
  sessionStore.setState(() => session);
}

if (typeof window !== "undefined")
  // Sair numa aba vale para todas: a outra recarrega e abre no estado novo.
  window.addEventListener("storage", (event) => {
    if (event.key === KEY && event.newValue !== event.oldValue) location.reload();
  });
