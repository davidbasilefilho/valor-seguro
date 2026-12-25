import { fitBudget, fitTag, fitTransaction } from "../domain/limits";
import { normalize } from "../domain/text";
import type { TableName, Tag } from "../domain/types";
import type { Change, Snapshot } from "./disk";

/**
 * Os registros de quem usava sem conta, prontos para entrar numa conta. Um rótulo que a conta já tem com o mesmo nome é
 * aproveitado, e os que ninguém usou só vão se a conta ainda não tem nenhum.
 */
export function changesToAdopt(guest: Pick<Snapshot, TableName>, accountTags: readonly Tag[]): Change[] {
  const byName = new Map(accountTags.map((tag) => [normalize(tag.name), tag.id]));
  const used = new Set([...guest.transactions, ...guest.budgets].flatMap((item) => item.tagIds));
  const same = new Map(
    guest.tags.flatMap((tag) => {
      const id = byName.get(normalize(tag.name));
      return id ? [[tag.id, id] as const] : [];
    })
  );
  const withTags = <Row extends { tagIds: string[] }>(row: Row): Row => ({
    ...row,
    tagIds: [...new Set(row.tagIds.map((id) => same.get(id) ?? id))],
  });
  return [
    ...guest.tags
      .filter((tag) => !same.has(tag.id) && (used.has(tag.id) || accountTags.length === 0))
      .map((value) => ({ table: "tags" as const, id: value.id, value: fitTag(value) })),
    ...guest.transactions.map((value) => ({
      table: "transactions" as const,
      id: value.id,
      value: fitTransaction(withTags(value)),
    })),
    ...guest.budgets.map((value) => ({ table: "budgets" as const, id: value.id, value: fitBudget(withTags(value)) })),
  ];
}
