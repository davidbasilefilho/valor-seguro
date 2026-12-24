import { convexTest } from "convex-test";
import { expect, test } from "bun:test";
import { Glob } from "bun";

import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";
import { MAX_OPS, PAGE_SIZE, type Op } from "../convex/sync";

/** O `import.meta.glob` do Vite que o convex-test espera, feito com o Bun. */
function modules(directory: string, prefix: string) {
  const found: Record<string, () => Promise<unknown>> = {};
  for (const file of new Glob("**/*.{ts,js}").scanSync(directory))
    if (!/\.(d|test)\.ts$|config\.(ts|js)$/.test(file))
      found[`${prefix}/${file}`] = () => import(`${process.cwd()}/${directory}/${file}`);
  return found;
}

async function backend() {
  const t = convexTest(schema, modules("convex", "../convex"));
  for (const [path, directory] of [
    ["rateLimiter", "node_modules/@convex-dev/rate-limiter/dist/component"],
  ] as const) {
    const { default: componentSchema } = await import(`${process.cwd()}/${directory}/schema.js`);
    t.registerComponent(path, componentSchema, modules(directory, "./component"));
  }
  return { t, ana: t.withIdentity({ subject: "ana" }), bia: t.withIdentity({ subject: "bia" }) };
}

const id = (index: number) => `linha-${String(index).padStart(6, "0")}`;
const expense = (index: number, fields = {}): Op => ({
  table: "transactions",
  id: id(index),
  value: {
    title: "Mercado",
    notes: "",
    kind: "expense",
    amountCents: 100,
    date: "2026-12-24",
    tagIds: [],
    createdAt: index,
    ...fields,
  },
});

test("sem entrar não lê nem escreve", async () => {
  const { t } = await backend();
  await expect(t.query(api.sync.changes, { since: 0 })).rejects.toThrow("UNAUTHENTICATED");
  await expect(t.mutation(api.sync.push, { key: "k", ops: [expense(1)] })).rejects.toThrow("UNAUTHENTICATED");
});

test("uma conta não vê nem altera a outra, mesmo com o mesmo identificador", async () => {
  const { ana, bia } = await backend();
  await ana.mutation(api.sync.push, { key: "k1", ops: [expense(1)] });
  await bia.mutation(api.sync.push, { key: "k1", ops: [{ table: "transactions", id: id(1), value: null }] });
  expect((await bia.query(api.sync.changes, { since: 0 })).transactions).toEqual([]);
  expect((await ana.query(api.sync.changes, { since: 0 })).transactions).toHaveLength(1);
});

test("entrega só o que veio depois do cursor, sem dados internos", async () => {
  const { ana } = await backend();
  const first = await ana.mutation(api.sync.push, { key: "k1", ops: [expense(1), expense(2)] });
  await ana.mutation(api.sync.push, { key: "k2", ops: [expense(1, { title: "Feira" })] });
  const delta = await ana.query(api.sync.changes, { since: first.rev });
  expect(delta).toMatchObject({ cursor: 3, done: true, transactions: [{ id: id(1), title: "Feira" }] });
  expect(delta.transactions[0]).not.toHaveProperty("userId");
  expect(await ana.query(api.sync.changes, { since: 3 })).toMatchObject({ cursor: 3, transactions: [] });
});

test("apagar chega aos outros aparelhos, e desfazer traz a linha de volta", async () => {
  const { ana } = await backend();
  await ana.mutation(api.sync.push, { key: "k1", ops: [expense(1)] });
  await ana.mutation(api.sync.push, { key: "k2", ops: [{ table: "transactions", id: id(1), value: null }] });
  expect(await ana.query(api.sync.changes, { since: 1 })).toMatchObject({
    transactions: [],
    deleted: [{ table: "transactions", id: id(1) }],
  });
  await ana.mutation(api.sync.push, { key: "k3", ops: [expense(1)] });
  expect(await ana.query(api.sync.changes, { since: 0 })).toMatchObject({ deleted: [], transactions: [{ id: id(1) }] });
});

test("o mesmo envio repetido não desfaz uma mudança mais nova", async () => {
  const { ana } = await backend();
  await ana.mutation(api.sync.push, { key: "k1", ops: [expense(1)] });
  await ana.mutation(api.sync.push, { key: "k2", ops: [expense(1, { title: "Feira" })] });
  await ana.mutation(api.sync.push, { key: "k1", ops: [expense(1)] });
  const { transactions, cursor } = await ana.query(api.sync.changes, { since: 0 });
  expect(transactions[0]!.title).toBe("Feira");
  expect(cursor).toBe(2);
});

test("páginas cheias não pulam linhas de nenhuma tabela", async () => {
  const { ana } = await backend();
  const total = PAGE_SIZE + 120;
  for (let start = 0; start < total; start += MAX_OPS)
    await ana.mutation(api.sync.push, {
      key: `lote-${start}`,
      ops: Array.from({ length: Math.min(MAX_OPS, total - start) }, (_, index) => expense(start + index)),
    });
  await ana.mutation(api.sync.push, {
    key: "rotulo",
    ops: [{ table: "tags", id: "rotulo-01", value: { name: "Casa", color: "onca" } }],
  });
  const seen = new Set<string>();
  let since = 0;
  let tags = 0;
  for (let done = false; !done; ) {
    const page = await ana.query(api.sync.changes, { since });
    for (const row of page.transactions) seen.add(row.id);
    tags += page.tags.length;
    ({ cursor: since, done } = page);
  }
  expect(seen.size).toBe(total);
  expect(tags).toBe(1);
});

test.each([
  ["valor quebrado", expense(1, { amountCents: 1.5 })],
  ["valor negativo", expense(1, { amountCents: -1 })],
  ["título vazio", expense(1, { title: "  " })],
  ["data inventada", expense(1, { date: "ontem" })],
  ["rótulos demais", expense(1, { tagIds: Array.from({ length: 21 }, (_, index) => id(index)) })],
  ["identificador estranho", { ...expense(1), id: "../x" } as Op],
])("recusa %s e não grava nada do lote", async (_, bad) => {
  const { ana } = await backend();
  await expect(ana.mutation(api.sync.push, { key: "k", ops: [expense(2), bad] })).rejects.toThrow("REJECTED");
  expect((await ana.query(api.sync.changes, { since: 0 })).transactions).toEqual([]);
});

test("excluir a conta apaga tudo o que é dela e só dela", async () => {
  const { t, ana, bia } = await backend();
  await ana.mutation(api.sync.push, { key: "k1", ops: [expense(1), expense(2)] });
  await ana.mutation(api.sync.push, { key: "k2", ops: [{ table: "transactions", id: id(1), value: null }] });
  await bia.mutation(api.sync.push, { key: "k1", ops: [expense(1)] });
  await t.mutation(internal.sync.purge, { userId: "ana" });
  expect(await ana.query(api.sync.changes, { since: 0 })).toMatchObject({ cursor: 0, transactions: [], deleted: [] });
  expect((await bia.query(api.sync.changes, { since: 0 })).transactions).toHaveLength(1);
});
