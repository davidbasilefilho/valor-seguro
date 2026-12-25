import "fake-indexeddb/auto";
import "./window";
import { afterEach, expect, spyOn, test } from "bun:test";

import { createLiveQueryCollection } from "@tanstack/db";

import type { Cloud } from "../src/data/cloud";
import { eraseSpace, openDisk, peekDisk, type Change } from "../src/data/disk";
import { Rejected, Space } from "../src/data/space";
import type { Transaction } from "../src/domain/types";

const row = (id: string, title = "Mercado"): Transaction => ({
  id,
  title,
  notes: "",
  kind: "expense",
  amountCents: 100,
  date: "2026-12-24",
  tagIds: [],
  createdAt: 1,
});
const change = (value: Transaction): Change => ({ table: "transactions", id: value.id, value });
const tick = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

async function until(ready: () => boolean) {
  for (let i = 0; !ready(); i++) {
    if (i > 400) throw new Error("não aconteceu a tempo");
    await tick();
  }
}

/** Servidor de mentira com a mesma regra do real: revisão que cresce e entrega a partir do cursor. */
function fakeServer() {
  const log: { change: Change; rev: number }[] = [];
  const keys = new Set<string>();
  const spaces = new Set<Space>();
  const server = {
    log,
    keys,
    online: true,
    delivers: true,
    refuses: false,
    error: "sem rede",
    /** Enquanto não resolver, nenhuma escrita chega ao servidor. */
    gate: Promise.resolve(),
    deliver: () => {
      for (const space of spaces) {
        const fresh = log.filter(({ rev }) => rev > space.cursor);
        if (fresh.length)
          space.receive(
            fresh.map((item) => item.change),
            log.length
          );
      }
    },
    write: (value: Transaction) => {
      log.push({ change: change(value), rev: log.length + 1 });
      server.deliver();
    },
    cloud: {
      start: (space) => {
        spaces.add(space);
        server.deliver();
        return () => spaces.delete(space);
      },
      push: async (changes, key) => {
        await server.gate;
        await tick(1);
        if (!server.online) throw new Error(server.error);
        if (server.refuses) throw new Rejected("recusado");
        if (!keys.has(key)) for (const item of changes) log.push({ change: item, rev: log.length + 1 });
        keys.add(key);
        if (server.delivers) queueMicrotask(server.deliver);
        return log.length;
      },
    } satisfies Cloud,
  };
  return server;
}

let count = 0;
const opened: Space[] = [];
async function open(id: string, kind: "guest" | "user", server?: ReturnType<typeof fakeServer>) {
  const space = await Space.open(id, kind);
  opened.push(space);
  if (server) space.connect(() => Promise.resolve(server.cloud));
  return space;
}
const write = (space: Space, id: string, title?: string) =>
  space.mutate(({ transactions }) => void transactions.insert(row(id, title)));
const newId = () => `conta-${++count}`;
const titles = (space: Space) => space.collections.transactions.toArray.map((item) => item.title);
afterEach(async () => {
  await Promise.all(opened.splice(0).map((space) => space.close()));
});

test("sem conta: grava no aparelho e reabre com os dados", async () => {
  const id = newId();
  const first = await open(id, "guest");
  await first.mutate(({ transactions }) => transactions.insert(row("aaaaaaaa")));
  expect(titles(first)).toEqual(["Mercado"]);
  await first.close();
  const again = await open(id, "guest");
  expect(titles(again)).toEqual(["Mercado"]);
  await again.mutate(({ transactions }) =>
    transactions.update("aaaaaaaa", (draft) => {
      draft.title = "Feira";
    })
  );
  expect(titles(again)).toEqual(["Feira"]);
  await again.mutate(({ transactions }) => transactions.delete("aaaaaaaa"));
  expect((await (await openDisk(id)).load()).transactions).toEqual([]);
});

test("a escrita aparece antes de o servidor responder e continua depois", async () => {
  const server = fakeServer();
  let answer = () => {};
  server.gate = new Promise((resolve) => {
    answer = resolve;
  });
  const space = await open(newId(), "user", server);
  const shown = new Promise<void>((resolve) => {
    space.collections.transactions.subscribeChanges(() => resolve());
  });
  const saving = space.mutate(({ transactions }) => transactions.insert(row("aaaaaaaa")));
  await shown;
  expect(titles(space)).toEqual(["Mercado"]);
  expect(server.log).toEqual([]);
  answer();
  await saving;
  expect(titles(space)).toEqual(["Mercado"]);
  expect(server.log).toHaveLength(1);
  expect(Object.keys(server.log[0]!.change.value!).some((field) => field.startsWith("$"))).toBe(false);
});

test("uma recusa do servidor desfaz a escrita", async () => {
  const server = fakeServer();
  server.refuses = true;
  const space = await open(newId(), "user", server);
  await expect(space.mutate(({ transactions }) => transactions.insert(row("aaaaaaaa")))).rejects.toThrow("recusado");
  expect(titles(space)).toEqual([]);
});

test("reabre do disco sem rede e só pede o que mudou depois", async () => {
  const id = newId();
  const server = fakeServer();
  const first = await open(id, "user", server);
  await first.mutate(({ transactions }) => transactions.insert(row("aaaaaaaa")));
  await tick();
  await first.close();

  const offline = await open(id, "user");
  expect(titles(offline)).toEqual(["Mercado"]);
  expect(offline.cursor).toBe(1);
  await offline.close();

  server.write(row("bbbbbbbb", "Farmácia"));
  const again = await open(id, "user", server);
  await tick();
  expect(titles(again).toSorted()).toEqual(["Farmácia", "Mercado"]);
  expect(again.cursor).toBe(2);
});

test("o que foi escrito sem rede sobrevive a recarregar e sobe uma vez só", async () => {
  const id = newId();
  const server = fakeServer();
  server.online = false;
  const first = await open(id, "user", server);
  void first.mutate(({ transactions }) => transactions.insert(row("aaaaaaaa"))).catch(() => undefined);
  await tick(30);
  expect(first.pending.state).toBe(1);
  await first.close();

  server.online = true;
  const again = await open(id, "user", server);
  expect(titles(again)).toEqual(["Mercado"]);
  await until(() => again.pending.state === 0);
  expect(titles(again)).toEqual(["Mercado"]);
  expect(server.log).toHaveLength(1);
  expect(again.pending.state).toBe(0);
});

test("a consulta viva já nasce com as linhas do disco", async () => {
  const id = newId();
  const first = await open(id, "guest");
  await first.mutate(({ transactions }) => transactions.insert([row("aaaaaaaa"), row("bbbbbbbb")]));
  await first.close();
  const { collections } = await open(id, "guest");
  const live = createLiveQueryCollection({
    query: (q) => q.from({ item: collections.transactions }).orderBy(({ item }) => item.id, "desc"),
    startSync: true,
  });
  expect(live.toArray.map((item) => item.id)).toEqual(["bbbbbbbb", "aaaaaaaa"]);
  await live.cleanup();
});

test("duas abas: o que uma escreve sem rede aparece na outra e sobe mesmo se a primeira fechar", async () => {
  const id = newId();
  const server = fakeServer();
  server.online = false;
  const first = await open(id, "user", server);
  const second = await open(id, "user", server);
  void write(first, "aaaaaaaa", "Primeira").catch(() => undefined);
  void write(second, "bbbbbbbb", "Segunda").catch(() => undefined);
  await until(() => titles(first).length === 2 && titles(second).length === 2);
  expect(second.pending.state).toBe(2);
  expect((await peekDisk(id))?.queue).toHaveLength(2);

  await first.close();
  server.online = true;
  dispatchEvent(new Event("online"));
  await until(() => second.pending.state === 0);
  expect(server.log).toHaveLength(2);
  expect(titles(second).toSorted()).toEqual(["Primeira", "Segunda"]);
  expect((await peekDisk(id))?.queue).toEqual([]);
});

test("sem conta, duas abas se acompanham", async () => {
  const id = newId();
  const first = await open(id, "guest");
  const second = await open(id, "guest");
  await write(first, "aaaaaaaa");
  await until(() => titles(second).length === 1);
});

test("um erro que cita 400, 401 ou 422 não descarta a escrita", async () => {
  const server = fakeServer();
  server.online = false;
  server.error = "[Request ID: 40122400] Server Error";
  const space = await open(newId(), "user", server);
  const saving = write(space, "aaaaaaaa");
  await tick(30);
  expect(titles(space)).toEqual(["Mercado"]);
  server.online = true;
  dispatchEvent(new Event("online"));
  await saving;
  expect(server.log).toHaveLength(1);
});

test("uma recusa depois de recarregar também avisa", async () => {
  const id = newId();
  const server = fakeServer();
  server.online = false;
  const first = await open(id, "user", server);
  void write(first, "aaaaaaaa").catch(() => undefined);
  await until(() => first.pending.state === 1);
  await tick(20);
  await first.close();

  const again = await open(id, "user");
  const said: string[] = [];
  again.onRejected = (message) => void said.push(message);
  server.online = true;
  server.refuses = true;
  again.connect(() => Promise.resolve(server.cloud));
  await until(() => said.length > 0);
  expect(said).toEqual(["recusado"]);
  expect(titles(again)).toEqual([]);
});

test("fechar com um envio preso solta a trava para quem abrir depois", async () => {
  const id = newId();
  const stuck = fakeServer();
  stuck.gate = new Promise(() => {});
  const first = await open(id, "user", stuck);
  void write(first, "aaaaaaaa").catch(() => undefined);
  await tick(20);
  await first.close();
  const server = fakeServer();
  const again = await open(id, "user", server);
  await until(() => again.pending.state === 0);
  expect(server.log).toHaveLength(1);
});

test("se o pedaço do Convex não baixa, tenta de novo quando a rede volta", async () => {
  const server = fakeServer();
  const space = await open(newId(), "user");
  let tries = 0;
  space.connect(() => (++tries === 1 ? Promise.reject(new Error("sem rede")) : Promise.resolve(server.cloud)));
  await until(() => space.status.state === "offline");
  const saving = write(space, "aaaaaaaa");
  dispatchEvent(new Event("online"));
  await saving;
  expect(tries).toBe(2);
});

test("uma gravação que falha não deixa buraco: as linhas vão junto na próxima", async () => {
  const id = newId();
  const space = await open(id, "user");
  const full = spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("cheio", "QuotaExceededError");
  });
  space.receive([change(row("aaaaaaaa", "Perdida?"))], 1);
  await tick(20);
  full.mockRestore();
  expect((await peekDisk(id))?.cursor).toBe(0);
  space.receive([change(row("bbbbbbbb"))], 2);
  await space.close();
  const saved = await peekDisk(id);
  expect(saved?.cursor).toBe(2);
  expect(saved?.transactions).toHaveLength(2);
});

test("uma aba atrasada não grava por cima do que outra já recebeu", async () => {
  const id = newId();
  const ahead = await open(id, "user");
  const behind = await open(id, "user");
  ahead.receive([change(row("aaaaaaaa", "Velho")), change(row("aaaaaaaa", "Novo"))], 2);
  await tick(20);
  behind.receive([change(row("aaaaaaaa", "Velho"))], 1);
  await tick(20);
  expect(await peekDisk(id)).toMatchObject({ cursor: 2, transactions: [{ title: "Novo" }] });
});

test("sem IndexedDB, a conta continua gravando no servidor", async () => {
  const real = globalThis.indexedDB;
  const server = fakeServer();
  Object.defineProperty(globalThis, "indexedDB", { value: undefined, configurable: true });
  try {
    const space = await open(newId(), "user", server);
    await write(space, "aaaaaaaa");
    expect(titles(space)).toEqual(["Mercado"]);
    expect(server.log).toHaveLength(1);
  } finally {
    Object.defineProperty(globalThis, "indexedDB", { value: real, configurable: true });
  }
});

test("importar guarda tudo na fila de uma vez e sobe em lotes, mesmo se o app fechar no meio", async () => {
  const id = newId();
  const server = fakeServer();
  server.online = false;
  const first = await open(id, "user", server);
  await first.import(Array.from({ length: 450 }, (_, index) => change(row(`linha-${1000 + index}`))));
  expect(titles(first)).toHaveLength(450);
  expect((await peekDisk(id))?.queue).toHaveLength(3);
  await first.close();
  server.online = true;
  const again = await open(id, "user", server);
  expect(titles(again)).toHaveLength(450);
  await until(() => again.pending.state === 0);
  expect(server.log).toHaveLength(450);
});

test("sair apaga o banco com a fila dentro, mesmo com outra aba aberta", async () => {
  const id = newId();
  const server = fakeServer();
  server.online = false;
  const space = await open(id, "user", server);
  await open(id, "user", server);
  void write(space, "aaaaaaaa").catch(() => undefined);
  await until(() => space.pending.state === 1);
  await tick(20);
  await space.close();
  await eraseSpace(id);
  expect(await peekDisk(id)).toMatchObject({ transactions: [], queue: [], cursor: 0 });
});
