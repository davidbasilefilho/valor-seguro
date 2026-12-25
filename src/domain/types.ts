import type { ColorName } from "./colors";

export type Tag = { id: string; name: string; color: ColorName };

export type Kind = "expense" | "income";

export type Transaction = {
  id: string;
  title: string;
  notes: string;
  kind: Kind;
  /** Sempre positivo e inteiro: `kind` diz se entra ou sai. */
  amountCents: number;
  /** Dia no calendário da pessoa, `AAAA-MM-DD`, sem fuso. */
  date: string;
  tagIds: string[];
  createdAt: number;
};

export type Budget = {
  id: string;
  name: string;
  limitCents: number;
  /** Vazio conta todas as saídas. */
  tagIds: string[];
  /** `null` renova todo mês. */
  range: { start: string; end: string } | null;
  createdAt: number;
};

export type Tables = { tags: Tag; transactions: Transaction; budgets: Budget };
export type TableName = keyof Tables;
export const TABLE_NAMES = ["tags", "transactions", "budgets"] as const satisfies TableName[];
