import type { TransactionDraft } from "../data/actions";
import type { QuickEntry } from "../domain/quick-entry";
import type { Tag } from "../domain/types";

/** Sem título, vale o nome do rótulo; sem rótulo, o tipo. */
export const draftOf = (entry: QuickEntry, tags: readonly Tag[]): TransactionDraft => ({
  title:
    entry.title ||
    tags.find((tag) => entry.tagIds.includes(tag.id))?.name ||
    (entry.kind === "income" ? "Entrada" : "Saída"),
  notes: "",
  kind: entry.kind,
  amountCents: entry.amountCents ?? 0,
  date: entry.date,
  tagIds: entry.tagIds,
  newTags: entry.newTags,
});
