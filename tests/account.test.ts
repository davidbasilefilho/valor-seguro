import "fake-indexeddb/auto";
import "./window";
import { afterEach, beforeEach, expect, test } from "bun:test";

import { openDisk, peekDisk } from "../src/data/disk";
import type { Transaction } from "../src/domain/types";

const stored = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  },
});
globalThis.requestAnimationFrame = () => 0;

const { addTransaction } = await import("../src/data/actions");
const { draftOf } = await import("../src/features/draft");
const { parseQuickEntry } = await import("../src/domain/quick-entry");
const { toasts } = await import("../src/ui/toasts");
const toastsAdded: Parameters<typeof toasts.add>[0][] = [];
const showToast = toasts.add;
toasts.add = (toast) => {
  toastsAdded.push(toast);
  return showToast(toast);
};
const { adoptGuestData, countUnsent, finishGoogle, signIn, startAsGuest } = await import("../src/data/account");
const { closeSpace, spaceStore } = await import("../src/data/current");
const { accountOf, fetchToken } = await import("../src/data/cloud");
const { setSession } = await import("../src/data/session");

const row = (id: string, title: string): Transaction => ({
  id,
  title,
  notes: "",
  kind: "expense",
  amountCents: 100,
  date: "2026-12-24",
  tagIds: [],
  createdAt: 1,
});
const tokenOf = (sub: string) => `x.${btoa(JSON.stringify({ sub }))}.x`;

const realFetch = globalThis.fetch;
/** Responde às rotas de login; a conta tem o mesmo id que o começo do e-mail. */
const calls: string[] = [];
const respond = (reply: (path: string, body: { email?: string }) => Response) => {
  globalThis.fetch = (async (path: string, init?: RequestInit) => {
    calls.push(path);
    return reply(path, JSON.parse((init?.body as string) ?? "{}"));
  }) as typeof fetch;
};
beforeEach(() => {
  calls.length = 0;
  respond((_, { email = "" }) =>
    Response.json({ user: { id: email.split("@")[0]!.toLowerCase(), name: "Alguém", email } })
  );
});
afterEach(async () => {
  await closeSpace();
  stored.clear();
  setSession(null);
  globalThis.fetch = realFetch;
});

async function guestWith(id: string, rows: Transaction[]) {
  const disk = await openDisk(id);
  await disk.write(rows.map((value) => ({ table: "transactions", id: value.id, value })));
  disk.close();
  setSession({ kind: "guest", id });
}

test("o que foi lançado sem conta vai para a fila da conta, e só então a cópia antiga some", async () => {
  await guestWith("v-um", [row("aaaaaaaa", "Padaria"), row("bbbbbbbb", "x".repeat(150))]);
  await signIn("conta-um@teste.local", "senha");
  expect(await countUnsent("conta-um")).toBe(2);
  const space = spaceStore.state!;
  space.status.setState(() => "synced");
  await adoptGuestData(space);
  expect((await peekDisk("v-um"))?.transactions).toEqual([]);
  const [item] = (await peekDisk("conta-um"))!.queue;
  expect(item!.changes).toHaveLength(2);
  // O que passa do limite do servidor é ajustado, para um registro não travar os outros.
  expect(item!.changes[1]!.value).toMatchObject({ title: "x".repeat(120), notes: "x".repeat(150) });
});

test("os dados sem conta não entram em outra conta", async () => {
  await guestWith("v-dois", [row("aaaaaaaa", "Padaria")]);
  await signIn("conta-dois@teste.local", "senha");
  await closeSpace();
  setSession({ kind: "user", id: "outra", name: "Outra", email: "outra@teste.local" });
  expect(await countUnsent("outra")).toBe(0);
  const { openSpace } = await import("../src/data/current");
  const other = (await openSpace())!;
  other.status.setState(() => "synced");
  await adoptGuestData(other);
  expect(other.collections.transactions.size).toBe(0);
  expect((await peekDisk("v-dois"))?.transactions).toHaveLength(1);
});

test("entrar em outra conta não apaga o que a anterior ainda não enviou", async () => {
  setSession({ kind: "user", id: "ana", name: "Ana", email: "ana@teste.local" });
  const disk = await openDisk("ana");
  await disk.enqueue([
    { key: "k", changes: [{ table: "transactions", id: "aaaaaaaa", value: row("aaaaaaaa", "Feira") }] },
  ]);
  disk.close();
  await expect(signIn("bia@teste.local", "senha")).rejects.toThrow("uma mudança que não subiu");
  // Recusa antes de falar com o servidor: a sessão da conta anterior continua.
  expect(calls).toEqual([]);
  expect((await peekDisk("ana"))?.queue).toHaveLength(1);

  await signIn("Ana@teste.local", "senha");
  expect((await peekDisk("ana"))?.queue).toHaveLength(1);
});

test("sem nada pendente, a conta anterior sai do aparelho", async () => {
  setSession({ kind: "user", id: "ana2", name: "Ana", email: "ana2@teste.local" });
  const disk = await openDisk("ana2");
  await disk.write([{ table: "transactions", id: "aaaaaaaa", value: row("aaaaaaaa", "Feira") }], 1);
  disk.close();
  await signIn("bia2@teste.local", "senha");
  expect(await peekDisk("ana2")).toMatchObject({ transactions: [], cursor: 0 });
});

const bia = { id: "bia3", name: "Bia", email: "bia3@teste.local" };

test("a volta do Google não troca de conta com mudanças por enviar, e fecha a sessão recusada", async () => {
  setSession({ kind: "user", id: "ana3", name: "Ana", email: "ana3@teste.local" });
  const disk = await openDisk("ana3");
  await disk.enqueue([
    { key: "k", changes: [{ table: "transactions", id: "aaaaaaaa", value: row("aaaaaaaa", "Feira") }] },
  ]);
  disk.close();
  respond(() => Response.json({ user: bia }));
  await expect(finishGoogle()).rejects.toThrow("uma mudança que não subiu");
  expect(calls).toEqual(["/api/auth/get-session", "/api/auth/sign-out"]);
  expect((await peekDisk("ana3"))?.queue).toHaveLength(1);
});

test("a volta do Google leva o que foi lançado sem conta", async () => {
  await guestWith("v-tres", [row("aaaaaaaa", "Padaria")]);
  respond(() => Response.json({ user: { ...bia, id: "bia4" } }));
  await finishGoogle();
  expect(await countUnsent("bia4")).toBe(1);
});

test("quem começa não tem rótulos; um lançamento cria o dele, e desfazer leva os dois", async () => {
  await startAsGuest();
  const space = spaceStore.state!;
  const { tags, transactions } = space.collections;
  expect(tags.size).toBe(0);
  const entry = parseQuickEntry("uber 20", { today: "2026-12-24", tags: [], history: [] });
  addTransaction(space, draftOf(entry, []));
  expect(tags.toArray).toMatchObject([{ name: "Transporte", color: "tartaruga" }]);
  expect(transactions.toArray[0]!.tagIds).toEqual([tags.toArray[0]!.id]);
  (toastsAdded.at(-1)!.actionProps!.onClick as () => void)();
  expect([tags.size, transactions.size]).toEqual([0, 0]);
});

test("sem sessão na volta do Google, nada muda no aparelho", async () => {
  respond(() => Response.json(null));
  await expect(finishGoogle()).rejects.toThrow("não confirmou");
  expect(stored.size).toBe(0);
});

test("o token de outra conta não serve para este espaço", async () => {
  expect(accountOf(tokenOf("ana"))).toBe("ana");
  expect(accountOf("quebrado")).toBeUndefined();
  respond(() => Response.json({ token: tokenOf("bia") }));
  expect(await fetchToken("ana", () => false)).toBeNull();
  expect(await fetchToken("bia", () => false)).toBe(tokenOf("bia"));
});

test("busca o token de novo quando a rede volta; só um 401 encerra a sessão", async () => {
  let tries = 0;
  respond(() => {
    if (++tries === 1) throw new TypeError("sem rede");
    return tries === 2 ? new Response(null, { status: 503 }) : Response.json({ token: tokenOf("ana") });
  });
  const online = setInterval(() => dispatchEvent(new Event("online")), 5);
  expect(await fetchToken("ana", () => false)).toBe(tokenOf("ana"));
  clearInterval(online);
  expect(tries).toBe(3);
  respond(() => new Response(null, { status: 401 }));
  expect(await fetchToken("ana", () => false)).toBeNull();
});
