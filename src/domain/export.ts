import { formatDecimal } from "./money";
import type { Tag, Transaction } from "./types";

/** Aspas em tudo; um texto que começa como fórmula ganha apóstrofo, para a planilha não o executar. */
const cell = (text: string) =>
  `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;

/** CSV com ponto e vírgula e vírgula decimal, como o Excel em português espera. */
export function toCsv(transactions: readonly Transaction[], tags: readonly Tag[]) {
  const names = new Map(tags.map((tag) => [tag.id, tag.name]));
  const rows = transactions.map((item) =>
    [
      item.date,
      cell(item.title),
      (item.kind === "expense" ? "-" : "") + formatDecimal(item.amountCents).replaceAll(".", ""),
      cell(item.tagIds.flatMap((id) => names.get(id) ?? []).join(", ")),
      cell(item.notes),
    ].join(";")
  );
  return `\uFEFF${["Data;Título;Valor;Rótulos;Anotação", ...rows].join("\r\n")}\r\n`;
}
