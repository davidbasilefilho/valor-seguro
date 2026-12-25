import { describe, expect, test } from "bun:test";

import { changesToAdopt } from "../src/data/adopt";
import { filterTransactions, ledgerRows } from "../src/domain/filter";
import { frequentEntries, tagCompletions } from "../src/domain/quick-entry";
import { sealOf } from "../src/domain/seal";
import type { Tag, Transaction } from "../src/domain/types";

const tags: Tag[] = [
  { id: "t-casa", name: "Casa", color: "onca" },
  { id: "t-saude", name: "Saúde", color: "beija" },
  { id: "t-salario", name: "Salário extra", color: "arara" },
];
let created = 0;
const tx = (fields: Partial<Transaction>): Transaction => ({
  id: `x${++created}`,
  title: "Mercado",
  notes: "",
  kind: "expense",
  amountCents: 1000,
  date: "2026-12-24",
  tagIds: [],
  createdAt: created,
  ...fields,
});

describe("filtros", () => {
  const items = [
    tx({ id: "a", title: "Farmácia", notes: "dor de cabeça", tagIds: ["t-saude"] }),
    tx({ id: "b", kind: "income", title: "Freela", date: "2026-11-30", tagIds: ["t-salario"] }),
    tx({ id: "c", title: "Aluguel", tagIds: ["rotulo-apagado"] }),
  ];
  const found = (filters: Parameters<typeof filterTransactions>[2]) =>
    filterTransactions(items, tags, filters).map((item) => item.id);

  test("cada palavra pode estar no título, na anotação ou no rótulo, com ou sem acento", () => {
    expect(found({ busca: "farmacia SAUDE cabeca" })).toEqual(["a"]);
    expect(found({ busca: "farmacia aluguel" })).toEqual([]);
  });
  test("tipo, mês e rótulo se somam", () => {
    expect(found({ tipo: "income", mes: "2026-11" })).toEqual(["b"]);
    expect(found({ tipo: "income", mes: "2026-12" })).toEqual([]);
    expect(found({ rotulo: "t-saude" })).toEqual(["a"]);
  });
  test("um rótulo que foi apagado conta como sem rótulo", () => expect(found({ rotulo: "sem" })).toEqual(["c"]));
});

test("a lista abre um cabeçalho por dia com o saldo dele", () => {
  const rows = ledgerRows([
    tx({ id: "a", amountCents: 300 }),
    tx({ id: "b", kind: "income", amountCents: 1000 }),
    tx({ id: "c", date: "2026-12-23", amountCents: 50 }),
  ]);
  expect(rows.map((row) => (row.type === "day" ? [row.day, row.cents, row.count] : row.item.id))).toEqual([
    ["2026-12-24", 700, 2],
    "a",
    "b",
    ["2026-12-23", -50, 1],
    "c",
  ]);
});

test("sugere repetir só o que se repetiu, com o valor mais recente", () => {
  const history = [
    tx({ title: "Ônibus", amountCents: 520 }),
    tx({ title: "Padaria", amountCents: 1250 }),
    tx({ title: "onibus", amountCents: 440, date: "2026-12-20" }),
    tx({ title: "Padaria", date: "2026-01-02" }),
  ];
  expect(frequentEntries(history, "2026-10-01")).toEqual(["Ônibus 5,20"]);
});

test("completa o rótulo que está sendo escrito", () => {
  expect(tagCompletions("bônus 50 #sa", tags).map(({ text }) => text)).toEqual([
    "bônus 50 #Saúde ",
    "bônus 50 #Salário_extra ",
  ]);
  expect(tagCompletions("bônus 50 #sa ", tags)).toEqual([]);
});

test("o selo divide os anéis entre os quatro rótulos que mais pesaram", () => {
  const spend = [600, 200, 100, 50, 50].map((cents, index) => ({ tag: tags[index % 3], cents }) as never);
  const { rings, petals } = sealOf(spend, 3);
  expect(rings).toHaveLength(4);
  expect(rings.reduce((sum, ring) => sum + ring.share, 0)).toBeCloseTo(1);
  expect(rings[0]!.share).toBeGreaterThan(rings[1]!.share);
  expect(petals).toBe(12);
  expect(sealOf([], 0).rings).toEqual([{ color: "--primary", share: 1 }]);
});

describe("dados de quem usava sem conta", () => {
  const guest = {
    cursor: 0,
    tags: [
      { id: "v-casa", name: "casa", color: "mico" },
      { id: "v-pet", name: "Pet", color: "garca" },
      { id: "v-vazio", name: "Lazer", color: "lobo" },
    ] satisfies Tag[],
    transactions: [tx({ id: "gasto", tagIds: ["v-casa", "v-pet"] })],
    budgets: [],
  };
  test("aproveita o rótulo de mesmo nome e deixa os que ninguém usou", () => {
    const changes = changesToAdopt(guest, tags);
    expect(changes.map((change) => change.id)).toEqual(["v-pet", "gasto"]);
    expect(changes[1]!.value).toMatchObject({ tagIds: ["t-casa", "v-pet"] });
  });
  test("numa conta sem rótulos leva todos", () =>
    expect(changesToAdopt(guest, []).filter((change) => change.table === "tags")).toHaveLength(3));
});
