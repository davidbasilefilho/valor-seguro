import { describe, expect, test } from "bun:test";

import { budgetStatus } from "../src/domain/budgets";
import { addMonths, formatDay, formatMonth, formatMonthInline, makeDay, monthRange } from "../src/domain/dates";
import { toCsv } from "../src/domain/export";
import { moneyAsTyped, moneyError, parseMoney } from "../src/domain/money";
import { moneyInPlace, parseQuickEntry, splitEntries, tagCompletions, unfinishedTag } from "../src/domain/quick-entry";
import { cumulativeSpend, dailySpend, incomeOnlyTags, monthlyTotals, spendByTag } from "../src/domain/summary";
import { missingTag, rankTags } from "../src/domain/tag-words";
import type { Budget, Tag, Transaction } from "../src/domain/types";

const today = "2026-12-24"; // quinta-feira
const tags: Tag[] = [
  { id: "t-casa", name: "Casa", color: "onca" },
  { id: "t-saude", name: "Saúde", color: "beija" },
];
let created = 0;
const tx = (fields: Partial<Transaction>): Transaction => ({
  id: `x${++created}`,
  title: "Mercado",
  notes: "",
  kind: "expense",
  amountCents: 1000,
  date: today,
  tagIds: [],
  createdAt: created,
  ...fields,
});
const parse = (text: string, history: Transaction[] = []) => parseQuickEntry(text, { today, tags, history });

test.each([
  ["84,90", 8490],
  ["84,9", 8490],
  ["1.500", 150000],
  ["1.234,56", 123456],
  ["12.50", 1250],
  ["R$ 10", 1000],
  ["0", null],
  ["abc", null],
  ["1,234", null],
])("parseMoney(%s)", (text, cents) => expect(parseMoney(text)).toBe(cents as number));

describe("lançamento rápido", () => {
  test("lê valor, data e rótulo em qualquer ordem", () => {
    expect(parse("mercado 84,90 ontem #casa")).toMatchObject({
      title: "Mercado",
      amountCents: 8490,
      date: "2026-12-23",
      tagIds: ["t-casa"],
      kind: "expense",
    });
    expect(parse("#saude ontem 30 farmácia")).toMatchObject({
      title: "Farmácia",
      amountCents: 3000,
      tagIds: ["t-saude"],
    });
  });
  test.each([
    ["pão 5 anteontem", "2026-12-22"],
    ["pão 5 amanhã", "2026-12-25"],
    ["pão 5 depois de amanha", "2026-12-26"],
    ["pão 5 12/11", "2026-11-12"],
    ["pão 5 12/11/25", "2025-11-12"],
    ["pão 5 dia 30", "2026-11-30"],
    ["pão 5 na terça", "2026-12-22"],
    ["pão 5 quinta", "2026-12-17"],
    ["pão 5", today],
  ])("data de %s", (text, date) => {
    expect(parse(text)).toMatchObject({ title: "Pão", amountCents: 500, date });
  });
  test("escolhe o valor entre vários números", () => {
    expect(parse("3 pizzas 90")).toMatchObject({ title: "3 pizzas", amountCents: 9000 });
    expect(parse("cinema 24,50 sala 7")).toMatchObject({ title: "Cinema sala 7", amountCents: 2450 });
    expect(parse("R$ 40 linha 12")).toMatchObject({ title: "Linha 12", amountCents: 4000 });
  });
  test.each([
    ["celular parcela 3/12 200", { title: "Celular parcela 3/12", amountCents: 20000, date: today }],
    ["segunda parcela do carro 500", { title: "Segunda parcela do carro", amountCents: 50000, date: today }],
    ["quinta avenida 30", { title: "Quinta avenida", date: today }],
    ["feira segunda-feira 30", { title: "Feira", date: "2026-12-21" }],
    ["feira segunda R$ 30", { title: "Feira", amountCents: 3000, date: "2026-12-21" }],
    ["2,5 kg de carne 80", { title: "2,5 kg de carne", amountCents: 8000 }],
    ["carne 80 2,50 kg", { title: "Carne 2,50 kg", amountCents: 8000 }],
    ["arroz 5 kg", { title: "Arroz 5 kg", amountCents: null }],
    ["mercado 84,90, ontem", { title: "Mercado", amountCents: 8490, date: "2026-12-23" }],
    ["mercado, 84,90 ontem.", { title: "Mercado", amountCents: 8490, date: "2026-12-23" }],
  ])("%s", (text, expected) => expect(parse(text)).toMatchObject(expected));
  test("rótulo com símbolos no nome", () => {
    const list: Tag[] = [
      { id: "t-jardim", name: "Casa & jardim", color: "onca" },
      { id: "t-luz", name: "Água/Luz", color: "beija" },
    ];
    const read = (text: string) => parseQuickEntry(text, { today, tags: list, history: [] });
    const [completion] = tagCompletions("vaso 30 #casa_&", list);
    expect(completion!.text).toBe("vaso 30 #Casa_&_jardim ");
    expect(read(completion!.text)).toMatchObject({ title: "Vaso", tagIds: ["t-jardim"], newTags: [] });
    expect(read("conta 90 #agua/luz, ontem")).toMatchObject({ title: "Conta", tagIds: ["t-luz"], newTags: [] });
    expect(read("conta 90 #gás, ontem")).toMatchObject({ title: "Conta", newTags: ["gás"], date: "2026-12-23" });
  });
  test("sinal e palavras de entrada", () => {
    expect(parse("+200 pix da Bia")).toMatchObject({ kind: "income", amountCents: 20000, title: "Pix da Bia" });
    expect(parse("salário 5.000")).toMatchObject({ kind: "income", amountCents: 500000 });
  });
  test("aprende rótulo e tipo com o último igual, sem passar por cima do que foi escrito", () => {
    const history = [tx({ title: "MERCADO", tagIds: ["t-casa", "apagado"] })];
    expect(parse("mercado 10", history)).toMatchObject({ tagIds: ["t-casa"], learned: true });
    expect(parse("mercado 10 #saúde", history)).toMatchObject({ tagIds: ["t-saude"], learned: false });
  });
  test("rótulo novo e texto incompleto", () => {
    expect(parse("ração 90 #pet")).toMatchObject({ newTags: ["pet"], tagIds: [] });
    expect(parse("merca")).toMatchObject({ title: "Merca", amountCents: null });
    expect(parse("31/02 5")).toMatchObject({ date: today });
  });
});

test.each([
  ["mercado 84,90 ontem #casa", ["84,90", "ontem", "#casa"]],
  ["  #saude ontem, R$ 30 farmácia", ["#saude", "ontem", "R$ 30"]],
  ["conta 90, #gás, na terça.", ["90", "#gás", "na terça"]],
  ["3 pizzas 90", ["90"]],
  ["merca", []],
])("destaca em %p os trechos que entendeu", (text, parts) =>
  expect(parse(text).parts.map(({ start, end }) => text.slice(start, end))).toEqual(parts)
);

test.each([
  ["mercado 84,90 ", "R$ 84,90"],
  ["aluguel 1850 ontem ", "R$ 1.850,00"],
  ["ração 90 #pet ", "R$ 90,00"],
  // Pode ser a quantidade, e o valor ainda vem.
  ["pães 10 ", null],
  ["mercado R$ 84,90 ontem ", null],
  ["mercado ", null],
])("em %p o valor vira %p", (text, money) => expect(moneyInPlace(text, parse(text))?.text ?? null).toBe(money));

describe("valor enquanto é digitado", () => {
  const type = (keys: string) => {
    let text = "";
    let fromDot = false;
    for (const key of keys) {
      if (key === "." || key === ",") fromDot = key === ".";
      text = moneyAsTyped(text + key, key, fromDot);
    }
    return text;
  };
  test.each([
    ["8490", "8.490"],
    ["84,90", "84,90"],
    ["84.90", "84,90"],
    ["1.500", "1.500"],
    ["1500,5", "1.500,5"],
    ["1234567", "1.234.567"],
    ["007", "7"],
    [",5", "0,5"],
    ["12,345", "12,34"],
    ["abc", ""],
  ])("%s vira %s", (keys, shown) => expect(type(keys)).toBe(shown));
  test("colar aceita qualquer forma, e apagar não estraga o resto", () => {
    expect(moneyAsTyped("R$ 1234,5", null, false)).toBe("1.234,50");
    expect(moneyAsTyped("1.23", "", false)).toBe("123");
  });
});

describe("mais de um lançamento na frase", () => {
  const split = (text: string) => splitEntries(text, { today, tags, history: [] });
  test("cada valor vira um gasto, e o dia e o rótulo do fim valem para todos", () => {
    expect(split("café 7 e pão 5 ontem #casa")).toMatchObject([
      { title: "Café", amountCents: 700, date: "2026-12-23", tagIds: ["t-casa"] },
      { title: "Pão", amountCents: 500, date: "2026-12-23", tagIds: ["t-casa"] },
    ]);
    const text = "luz 90, água 40";
    const parts = split(text).flatMap((entry) => entry.parts);
    expect(parts.map(({ start, end }) => text.slice(start, end))).toEqual(["90", "40"]);
  });
  test("cada valor vira dinheiro com o próprio número", () => {
    const text = "café 7 e pão 5,50 ";
    expect(moneyInPlace(text, { parts: split(text).flatMap((entry) => entry.parts) })).toEqual({
      start: 5,
      end: 6,
      text: "R$ 7,00",
    });
  });
  test.each(["pão e leite 12", "10 pães e 5 pizzas 90", "mercado 84,90, ontem", "café 7", ""])("%p é um só", (text) =>
    expect(split(text)).toEqual([])
  );
});

test("sabe quando o rótulo está pela metade", () => {
  expect(unfinishedTag("cinema 30 #ca", tags)).toBe("ca");
  expect(unfinishedTag("cinema 30 #casa", tags)).toBeNull();
  expect(unfinishedTag("cinema 30 #ca ", tags)).toBeNull();
  expect(unfinishedTag("cinema 30 #pet", tags)).toBeNull();
});

test("na primeira vez, o título já diz o rótulo; depois vale o que a pessoa escolheu", () => {
  expect(parse("conta de luz 90")).toMatchObject({ tagIds: ["t-casa"], learned: true });
  expect(parse("luz 90 #saúde")).toMatchObject({ tagIds: ["t-saude"], learned: false });
  expect(parse("luz 90", [tx({ title: "Luz" })])).toMatchObject({ tagIds: [] });
});

test("um rótulo comum nasce com o lançamento, a não ser que a pessoa já tenha recusado", () => {
  expect(parse("uber 20")).toMatchObject({ newTags: ["Transporte"], learned: true });
  expect(parse("uber 20 #pet")).toMatchObject({ newTags: ["pet"] });
  expect(parse("uber 20", [tx({ title: "Táxi", tagIds: ["apagado"] })])).toMatchObject({ newTags: [] });
  expect(parse("presente 20")).toMatchObject({ newTags: [] });
  expect(missingTag("Transporte", tags)).toBe("Transporte");
  expect(missingTag("Casa", tags)).toBeNull();
});

test("um número que não serve de valor diz por quê", () => {
  expect(parse("mercado 0")).toMatchObject({ title: "Mercado", amountCents: null, amountProblem: "zero" });
  expect(parse("mercado 99999999999")).toMatchObject({ amountCents: null, amountProblem: "high" });
  expect(parse("mercado")).toMatchObject({ amountCents: null, amountProblem: null });
  expect(parse("coca 0 5")).toMatchObject({ title: "Coca 0", amountCents: 500, amountProblem: null });
  expect(moneyError("0,00", "800")).toContain("maior que zero");
  expect(moneyError("", "800")).toBe("Escreva um valor, como 800.");
});

test("sugere primeiro o rótulo que o título já diz", () => {
  const income = new Set(["t-casa"]);
  const names = (title: string, kind: "income" | "expense") => rankTags(tags, title, kind, income).map(({ id }) => id);
  expect(names("Farmácia", "expense")[0]).toBe("t-saude");
  expect(names("Presente", "expense").at(-1)).toBe("t-casa");
  expect(names("Presente", "income")[0]).toBe("t-casa");
});

test("rótulo que só recebeu entradas não entra em orçamento", () => {
  const list = [tx({ kind: "income", tagIds: ["t-casa"] }), tx({ tagIds: ["t-saude"] })];
  expect([...incomeOnlyTags(list, tags)]).toEqual(["t-casa"]);
});

test("soma o que saiu em cada dia do mês", () => {
  const days = dailySpend([tx({ date: "2026-12-03" }), tx({ date: "2026-12-03" }), tx({ kind: "income" })], "2026-12");
  expect(days).toHaveLength(31);
  expect(days[2]).toBe(2000);
  expect(days.filter(Boolean)).toHaveLength(1);
});

test("calendário", () => {
  expect(monthRange("2028-02")).toEqual({ start: "2028-02-01", end: "2028-02-29" });
  expect(addMonths("2026-01", -1)).toBe("2025-12");
  expect(makeDay(2026, 2, 31)).toBeNull();
  expect(formatDay("2026-12-23", today)).toBe("Ontem");
  expect([formatMonth("2026-10"), formatMonthInline("2026-10")]).toEqual(["Outubro de 2026", "outubro de 2026"]);
});

describe("orçamento", () => {
  const budget: Budget = { id: "b", name: "Casa", limitCents: 80000, tagIds: ["t-casa"], range: null, createdAt: 0 };
  test("conta só as saídas dos rótulos dentro do mês", () => {
    const status = budgetStatus(
      budget,
      [
        tx({ tagIds: ["t-casa"], amountCents: 30000 }),
        tx({ tagIds: ["t-saude"], amountCents: 5000 }),
        tx({ tagIds: ["t-casa"], amountCents: 900, kind: "income" }),
        tx({ tagIds: ["t-casa"], amountCents: 700, date: "2026-11-30" }),
      ],
      today
    );
    expect(status).toMatchObject({ spentCents: 30000, leftCents: 50000, state: "ok" });
    expect(status.perDayCents).toBe(Math.floor(50000 / 8)); // 24 a 31, com hoje
  });
  test("um mês que passou é medido nele mesmo", () => {
    const list = [tx({ tagIds: ["t-casa"], amountCents: 90000 }), tx({ tagIds: ["t-casa"], date: "2026-10-05" })];
    expect(budgetStatus(budget, list, today, "2026-10")).toMatchObject({
      start: "2026-10-01",
      end: "2026-10-31",
      spentCents: 1000,
      state: "ended",
    });
  });
  test("estados", () => {
    const at = (cents: number, day: string) =>
      budgetStatus(budget, [tx({ tagIds: ["t-casa"], amountCents: cents, date: "2026-12-01" })], day).state;
    expect(at(80001, today)).toBe("over");
    expect(at(60000, "2026-12-05")).toBe("fast");
    expect(at(60000, "2026-12-28")).toBe("ok");
    expect(budgetStatus({ ...budget, range: { start: "2026-01-01", end: "2026-01-31" } }, [], today).state).toBe(
      "ended"
    );
  });
});

test("resumos somam o total e mantêm meses vazios", () => {
  const list = [
    tx({ tagIds: ["t-casa", "t-saude"], amountCents: 100 }),
    tx({ tagIds: ["apagado"], amountCents: 300, date: "2026-12-02" }),
    tx({ kind: "income", amountCents: 900, date: "2026-10-05" }),
  ];
  expect(spendByTag(list, tags)).toEqual([
    { tag: null, cents: 300 },
    { tag: tags[0]!, cents: 100 },
  ]);
  expect(monthlyTotals(list, "2026-12", 3).map((item) => [item.month, item.incomeCents, item.expenseCents])).toEqual([
    ["2026-10", 900, 0],
    ["2026-11", 0, 0],
    ["2026-12", 0, 400],
  ]);
  const line = cumulativeSpend(list, "2026-12", today);
  expect(line).toHaveLength(24);
  expect(line.at(-1)).toEqual({ day: 24, cents: 400 });
});

test("CSV neutraliza fórmulas", () => {
  const csv = toCsv([tx({ title: '=HYPERLINK("x")', amountCents: 123456, tagIds: ["t-casa"] })], tags);
  expect(csv).toContain(`2026-12-24;"'=HYPERLINK(""x"")";-1234,56;"Casa";""`);
});
