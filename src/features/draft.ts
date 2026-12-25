import type { TransactionDraft } from "../data/actions";
import type { QuickEntry } from "../domain/quick-entry";
import type { Tag, Transaction } from "../domain/types";

/** Sem título, vale o nome do rótulo; sem rótulo, o tipo. */
export const titleOf = (
  { title, tagIds, kind }: Readonly<Pick<Transaction, "title" | "tagIds" | "kind">>,
  tags: readonly Tag[]
) => title || tags.find((tag) => tagIds.includes(tag.id))?.name || (kind === "income" ? "Entrada" : "Gasto");

export const draftOf = (entry: QuickEntry, tags: readonly Tag[]): TransactionDraft => ({
  title: titleOf(entry, tags),
  notes: "",
  kind: entry.kind,
  amountCents: entry.amountCents ?? 0,
  date: entry.date,
  tagIds: entry.tagIds,
  newTags: entry.newTags,
});
