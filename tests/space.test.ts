import "fake-indexeddb/auto";
import "./window";
import { afterEach, expect, test } from "bun:test";

import { createLiveQueryCollection } from "@tanstack/db";
import { NonRetriableError } from "@tanstack/offline-transactions";

import type { Cloud } from "../src/data/cloud";
import { eraseSpace, openDisk, type Change } from "../src/data/disk";
import { Space } from "../src/data/space";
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
        if (!server.online) throw new Error("sem rede");
        if (server.refuses) throw new NonRetriableError("recusado");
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
  expect(await first.unsent()).toBe(1);
  await first.close();

  server.online = true;
  const again = await open(id, "user", server);
  for (let i = 0; i < 60 && server.log.length === 0; i++) await tick(50);
  await tick(20);
  expect(titles(again)).toEqual(["Mercado"]);
  expect(server.log).toHaveLength(1);
  expect(await again.unsent()).toBe(0);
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

test("sair apaga o banco e a fila", async () => {
  const id = newId();
  const space = await open(id, "guest");
  await space.mutate(({ transactions }) => transactions.insert(row("aaaaaaaa")));
  await space.close();
  await eraseSpace(id);
  expect((await (await openDisk(id)).load()).transactions).toEqual([]);
});
