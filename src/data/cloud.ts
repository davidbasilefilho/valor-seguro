import { ConvexClient } from "convex/browser";
import { ConvexError } from "convex/values";

import { api } from "../../convex/_generated/api";
import type { Change } from "./disk";
import { Rejected, type Space } from "./space";
import { backoff, networkOr } from "./wait";

export type Cloud = {
  /** Mantém o espaço em dia com o servidor; devolve como parar. */
  readonly start: (space: Space) => () => void;
  /** Envia um lote e devolve a revisão em que ele aparece nas mudanças. */
  readonly push: (changes: readonly Change[], key: string) => Promise<number>;
};

const TOKEN_URL = "/api/auth/convex/token";

type ServerError = { code?: string; message?: string; kind?: string };
const errorData = (error: unknown): ServerError | undefined =>
  error instanceof ConvexError ? (error.data as ServerError) : undefined;

const toOp = ({ table, id, value }: Change) => {
  if (value === null) return { table, id, value };
  const { id: _, ...fields } = value;
  return { table, id, value: fields };
};

/** De quem é o token. O Convex confere a assinatura; aqui basta saber se é a mesma pessoa. */
export function accountOf(token: string): string | undefined {
  try {
    const payload = token.split(".")[1]!.replaceAll("-", "+").replaceAll("_", "/");
    return (JSON.parse(atob(payload)) as { sub?: string }).sub;
  } catch {
    return undefined;
  }
}

/**
 * Busca o token da sessão, insistindo enquanto a rede ou o servidor falharem. `null` quer dizer que a sessão acabou ou
 * é de outra conta: o que está neste aparelho não pode subir para ela.
 */
export async function fetchToken(account: string, isStopped: () => boolean): Promise<string | null> {
  for (let attempt = 0; !isStopped(); attempt++) {
    const response = await fetch(TOKEN_URL, { credentials: "same-origin" }).catch(() => null);
    if (response?.status === 401) return null;
    if (response?.ok) {
      const { token }: { token: string } = await response.json();
      return accountOf(token) === account ? token : null;
    }
    await networkOr(backoff(attempt));
  }
  return null;
}

export function createCloud(url: string): Cloud {
  const client = new ConvexClient(url);
  let signIn = () => {};
  const signedIn = new Promise<void>((resolve) => {
    signIn = resolve;
  });

  return {
    start: (space) => {
      let stopWatching = () => {};
      let stopped = false;
      let caughtUp = false;
      const show = () => {
        if (stopped || space.status.state === "expired") return;
        const { isWebSocketConnected } = client.connectionState();
        space.status.setState(() =>
          isWebSocketConnected ? (caughtUp ? "synced" : "connecting") : navigator.onLine ? "connecting" : "offline"
        );
      };

      /**
       * Pede só o que veio depois do cursor. Cada entrega avança o cursor e refaz o pedido a partir dele, então nada
       * desce duas vezes.
       */
      const watch = () => {
        stopWatching();
        if (stopped) return;
        const since = space.cursor;
        stopWatching = client.onUpdate(
          api.sync.changes,
          { since },
          (delta) => {
            caughtUp = delta.done;
            space.receive(
              [
                ...delta.tags.map((value) => ({ table: "tags", id: value.id, value })),
                ...delta.transactions.map((value) => ({ table: "transactions", id: value.id, value })),
                ...delta.budgets.map((value) => ({ table: "budgets", id: value.id, value })),
                ...delta.deleted.map(({ table, id }) => ({ table, id, value: null })),
              ] as Change[],
              delta.cursor
            );
            show();
            if (delta.cursor > since) queueMicrotask(watch);
          },
          () => {
            // Uma falha do servidor não apaga o que já está na tela; tenta de novo em instantes.
            caughtUp = false;
            show();
            setTimeout(watch, 3_000);
          }
        );
      };

      const authenticate = () =>
        client.setAuth(
          async () => {
            // O Convex pede o token uma vez só; quem insiste é `fetchToken`.
            const token = await fetchToken(space.id, () => stopped);
            if (token === null && !stopped) space.status.setState(() => "expired");
            return token;
          },
          (authenticated) => {
            if (!authenticated) return;
            signIn();
            watch();
          }
        );
      authenticate();
      // A pessoa pode ter entrado de novo em outra aba.
      const retry = () => {
        if (document.visibilityState !== "visible" || space.status.state !== "expired") return;
        space.status.setState(() => "connecting");
        authenticate();
      };
      document.addEventListener("visibilitychange", retry);
      const stopStates = client.client.subscribeToConnectionState(show);
      addEventListener("offline", show);
      return () => {
        stopped = true;
        stopWatching();
        stopStates();
        removeEventListener("offline", show);
        document.removeEventListener("visibilitychange", retry);
        void client.close();
      };
    },
    push: async (changes, key) => {
      await signedIn;
      try {
        const { rev } = await client.mutation(api.sync.push, { key, ops: changes.map(toOp) as never });
        return rev;
      } catch (error) {
        const data = errorData(error);
        if (data?.code === "REJECTED") throw new Rejected(data.message ?? "O servidor recusou a mudança.");
        throw error;
      }
    },
  };
}
