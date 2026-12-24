import { monthOf } from "./dates";
import { normalize } from "./text";
import type { Kind, Tag, Transaction } from "./types";

export type Filters = {
  busca?: string;
  tipo?: Kind;
  /** Id do rótulo, ou `sem` para o que não tem nenhum. */
  rotulo?: string;
  mes?: string;
};

/** Procura no título, na anotação e no nome dos rótulos; cada palavra precisa aparecer em algum deles. */
export function filterTransactions(
  items: readonly Transaction[],
  tags: readonly Tag[],
  { busca, tipo, rotulo, mes }: Filters
) {
  const words = normalize(busca ?? "")
    .split(" ")
    .filter(Boolean);
  const names = new Map(tags.map((tag) => [tag.id, normalize(tag.name)]));
  return items.filter((item) => {
    if (mes && monthOf(item.date) !== mes) return false;
    if (tipo && item.kind !== tipo) return false;
    const known = item.tagIds.filter((id) => names.has(id));
    if (rotulo === "sem" ? known.length > 0 : rotulo && !known.includes(rotulo)) return false;
    if (words.length === 0) return true;
    const text = `${normalize(item.title)} ${normalize(item.notes)} ${known.map((id) => names.get(id)).join(" ")}`;
    return words.every((word) => text.includes(word));
  });
}

export type LedgerRow =
  | { type: "day"; day: string; cents: number; count: number }
  | { type: "item"; item: Transaction };

/** A lista com um cabeçalho por dia e o saldo dele. Espera os itens já em ordem. */
export function ledgerRows(items: readonly Transaction[]): LedgerRow[] {
  const rows: LedgerRow[] = [];
  let header: Extract<LedgerRow, { type: "day" }> | undefined;
  for (const item of items) {
    if (header?.day !== item.date) {
      header = { type: "day", day: item.date, cents: 0, count: 0 };
      rows.push(header);
    }
    header.cents += item.kind === "income" ? item.amountCents : -item.amountCents;
    header.count += 1;
    rows.push({ type: "item", item });
  }
  return rows;
}
