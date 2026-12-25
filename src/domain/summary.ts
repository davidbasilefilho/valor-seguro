import { addMonths, monthOf, monthRange } from "./dates";
import type { Tag, Transaction } from "./types";

export type Totals = { incomeCents: number; expenseCents: number; count: number };

export function totalsOf(transactions: Iterable<Transaction>): Totals {
  const totals = { incomeCents: 0, expenseCents: 0, count: 0 };
  for (const { kind, amountCents } of transactions) {
    totals[kind === "income" ? "incomeCents" : "expenseCents"] += amountCents;
    totals.count += 1;
  }
  return totals;
}

export const inMonth = (transactions: readonly Transaction[], month: string) =>
  transactions.filter((item) => monthOf(item.date) === month);

/** Os últimos `length` meses até `month`, inclusive os vazios. */
export function monthlyTotals(transactions: readonly Transaction[], month: string, length: number) {
  const months = Array.from({ length }, (_, index) => ({
    month: addMonths(month, index - length + 1),
    incomeCents: 0,
    expenseCents: 0,
  }));
  const byMonth = new Map(months.map((item) => [item.month, item]));
  for (const { date, kind, amountCents } of transactions) {
    const item = byMonth.get(monthOf(date));
    if (item) item[kind === "income" ? "incomeCents" : "expenseCents"] += amountCents;
  }
  return months;
}

export type TagSpend = { tag: Tag | null; cents: number };

/**
 * Saídas por rótulo, da maior para a menor. Um gasto com vários rótulos conta no primeiro, para a soma das partes ser o
 * total do mês.
 */
export function spendByTag(transactions: readonly Transaction[], tags: readonly Tag[]): TagSpend[] {
  const byId = new Map(tags.map((tag) => [tag.id, tag]));
  const totals = new Map<Tag | null, number>();
  for (const { kind, tagIds, amountCents } of transactions) {
    if (kind !== "expense") continue;
    const tag = tagIds.map((id) => byId.get(id)).find(Boolean) ?? null;
    totals.set(tag, (totals.get(tag) ?? 0) + amountCents);
  }
  return [...totals].map(([tag, cents]) => ({ tag, cents })).toSorted((a, b) => b.cents - a.cents);
}

/** Saídas acumuladas a cada dia do mês; para em `until`, porque o futuro ainda não aconteceu. */
export function cumulativeSpend(transactions: readonly Transaction[], month: string, until: string) {
  const { end } = monthRange(month);
  const perDay = new Map<number, number>();
  for (const { kind, date, amountCents } of transactions)
    if (kind === "expense" && monthOf(date) === month) {
      const day = Number(date.slice(8));
      perDay.set(day, (perDay.get(day) ?? 0) + amountCents);
    }
  const last = until < `${month}-01` ? 0 : Number((until < end ? until : end).slice(8));
  let cents = 0;
  return Array.from({ length: last }, (_, index) => {
    cents += perDay.get(index + 1) ?? 0;
    return { day: index + 1, cents };
  });
}

/** Do mais novo para o mais antigo; no mesmo dia, o lançado por último primeiro. */
export const byNewest = (a: Transaction, b: Transaction) =>
  a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1;

/** Quanto saiu em cada dia do mês, do dia 1 ao último. */
export function dailySpend(transactions: readonly Transaction[], month: string): number[] {
  const days = Array.from({ length: Number(monthRange(month).end.slice(8)) }, () => 0);
  for (const { kind, date, amountCents } of inMonth(transactions, month))
    if (kind === "expense") days[Number(date.slice(8)) - 1]! += amountCents;
  return days;
}

/** Rótulos que só receberam entradas, como o salário: não têm gasto para limitar. */
export function incomeOnlyTags(transactions: readonly Transaction[], tags: readonly Tag[]): Set<string> {
  const used = (kind: Transaction["kind"]) =>
    new Set(transactions.filter((item) => item.kind === kind).flatMap(({ tagIds }) => tagIds));
  const spent = used("expense");
  const received = used("income");
  return new Set(
    tags.filter(({ id, name }) => !spent.has(id) && (received.has(id) || name === "Salário")).map(({ id }) => id)
  );
}
