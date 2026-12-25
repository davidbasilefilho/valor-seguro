import { nextColor } from "../domain/colors";
import { formatDayNear, today } from "../domain/dates";
import { fitBudget, fitTag, fitTransaction } from "../domain/limits";
import { formatMoney } from "../domain/money";
import { commonTag } from "../domain/tag-words";
import { normalize } from "../domain/text";
import type { Budget, TableName, Tables, Tag, Transaction } from "../domain/types";
import { toasts } from "../ui/toasts";
import { notSaved } from "./not-saved";
import type { Collections, Space } from "./space";

/** As escritas aparecem na hora. Uma falha só chega aqui quando a tela já voltou ao que era. */
function write(space: Space, apply: (collections: Collections) => void) {
  space.mutate(apply).catch(notSaved);
}

const undoable = (title: string, undo: () => void) => {
  const id = toasts.add({
    title,
    timeout: 8_000,
    actionProps: {
      children: "Desfazer",
      onClick: () => {
        undo();
        toasts.close(id);
      },
    },
  });
};

/** Os campos virtuais do TanStack DB não voltam para a coleção. */
const copy = <Row extends object>(row: Row) =>
  Object.fromEntries(Object.entries(row).filter(([field]) => !field.startsWith("$"))) as Row;

function remove<Name extends TableName>(space: Space, table: Name, row: Tables[Name], title: string) {
  const saved = copy(row);
  write(space, (collections) => void collections[table].delete(row.id));
  undoable(title, () =>
    write(space, (collections) => {
      (collections[table].insert as (value: object) => void)(saved);
    })
  );
}

/** Cria os rótulos que ainda não existem e devolve os ids de todos os nomes. */
function ensureTags(space: Space, names: readonly string[]) {
  const existing = space.collections.tags.toArray;
  const created: Tag[] = [];
  const ids = names.map((name) => {
    const found = [...existing, ...created].find((tag) => normalize(tag.name) === normalize(name));
    if (found) return found.id;
    const used = [...existing, ...created].map((item) => item.color);
    const common = commonTag(name);
    const own = common && normalize(common.name) === normalize(name) && !used.includes(common.color);
    const tag: Tag = fitTag({
      id: crypto.randomUUID(),
      name: name.charAt(0).toUpperCase() + name.slice(1),
      color: own ? common.color : nextColor(used),
    });
    created.push(tag);
    return tag.id;
  });
  return { ids, created };
}

export type TransactionDraft = Omit<Transaction, "id" | "createdAt"> & { newTags: string[] };

export function addTransaction(space: Space, { newTags, ...draft }: TransactionDraft) {
  const { ids, created } = ensureTags(space, newTags);
  const id = crypto.randomUUID();
  write(space, ({ tags, transactions }) => {
    for (const tag of created) tags.insert(tag);
    transactions.insert(fitTransaction({ ...draft, id, tagIds: [...draft.tagIds, ...ids], createdAt: Date.now() }));
  });
  const day = draft.date === today() ? "" : `, ${formatDayNear(draft.date, today()).toLowerCase()}`;
  undoable(`${draft.title}, ${formatMoney(draft.amountCents)}${day}`, () =>
    write(space, ({ tags, transactions, budgets }) => {
      transactions.delete(id);
      // O rótulo que nasceu com ele vai junto, se nada mais o usa.
      const inUse = new Set(
        [...transactions.toArray, ...budgets.toArray].flatMap((item) => (item.id === id ? [] : item.tagIds))
      );
      for (const tag of created) if (tags.has(tag.id) && !inUse.has(tag.id)) tags.delete(tag.id);
    })
  );
}

export function saveTransaction(space: Space, id: string, { newTags, ...draft }: TransactionDraft) {
  const { ids, created } = ensureTags(space, newTags);
  write(space, ({ tags, transactions }) => {
    for (const tag of created) tags.insert(tag);
    transactions.update(
      id,
      (row) => void Object.assign(row, fitTransaction({ ...draft, tagIds: [...draft.tagIds, ...ids] }))
    );
  });
}

export const removeTransaction = (space: Space, row: Transaction) =>
  remove(space, "transactions", row, `${row.title} foi apagado`);

type BudgetDraft = Omit<Budget, "id" | "createdAt"> & { newTags: string[] };

export function saveBudget(space: Space, id: string | null, { newTags, ...rest }: BudgetDraft) {
  const { ids, created } = ensureTags(space, newTags);
  const draft = { ...rest, tagIds: [...rest.tagIds, ...ids] };
  write(space, ({ tags, budgets }) => {
    for (const tag of created) tags.insert(tag);
    if (id) budgets.update(id, (row) => void Object.assign(row, fitBudget(draft)));
    else budgets.insert({ ...fitBudget(draft), id: crypto.randomUUID(), createdAt: Date.now() });
  });
}

export const removeBudget = (space: Space, row: Budget) =>
  remove(space, "budgets", row, `O orçamento ${row.name} foi apagado`);

export const saveTag = (space: Space, id: string | null, draft: Omit<Tag, "id">) =>
  write(space, ({ tags }) => {
    if (id) tags.update(id, (row) => void Object.assign(row, fitTag(draft)));
    else tags.insert({ ...fitTag(draft), id: crypto.randomUUID() });
  });

export const removeTag = (space: Space, row: Tag) => remove(space, "tags", row, `O rótulo ${row.name} foi apagado`);
