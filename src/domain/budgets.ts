import { daysBetween, monthOf, monthRange } from "./dates";
import type { Budget, Transaction } from "./types";

export type BudgetStatus = {
  start: string;
  end: string;
  spentCents: number;
  /** Negativo quando passou do limite. */
  leftCents: number;
  /** De 0 em diante; acima de 1 passou do limite. */
  used: number;
  /** Quanto do período já passou, de 0 a 1. */
  elapsed: number;
  /** Quanto dá para gastar por dia até o fim; zero sem saldo ou com o período encerrado. */
  perDayCents: number;
  state: "ok" | "fast" | "over" | "ended";
};

export const countsIn = (budget: Budget, transaction: Transaction) =>
  transaction.kind === "expense" &&
  (budget.tagIds.length === 0 || transaction.tagIds.some((id) => budget.tagIds.includes(id)));

/** Como vai um limite. Um que renova todo mês é medido no mês pedido, que pode já ter acabado. */
export function budgetStatus(
  budget: Budget,
  transactions: readonly Transaction[],
  today: string,
  month = monthOf(today)
): BudgetStatus {
  const { start, end } = budget.range ?? monthRange(month);
  let spentCents = 0;
  for (const transaction of transactions)
    if (transaction.date >= start && transaction.date <= end && countsIn(budget, transaction))
      spentCents += transaction.amountCents;
  const leftCents = budget.limitCents - spentCents;
  const total = daysBetween(start, end) + 1;
  const passed = Math.min(total, Math.max(0, daysBetween(start, today) + 1));
  const daysLeft = today > end ? 0 : total - Math.max(0, passed - 1);
  const used = spentCents / budget.limitCents;
  const elapsed = passed / total;
  return {
    start,
    end,
    spentCents,
    leftCents,
    used,
    elapsed,
    perDayCents: daysLeft > 0 && leftCents > 0 ? Math.floor(leftCents / daysLeft) : 0,
    // Um décimo de folga: gastar a compra do mês no dia 2 ainda não é um problema a apontar.
    state: leftCents < 0 ? "over" : today > end ? "ended" : used > elapsed + 0.1 && used > 0.5 ? "fast" : "ok",
  };
}
