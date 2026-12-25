import { createLiveQueryCollection } from "@tanstack/db";

import type { Space } from "./space";

/**
 * As consultas que toda tela usa, uma vez por espaço. Nascem prontas a partir do disco e se atualizam linha a linha,
 * sem refazer a lista a cada mudança.
 */
const createViews = ({ collections, id }: Space) => ({
  tags: createLiveQueryCollection({
    id: `${id}:view:tags`,
    startSync: true,
    gcTime: 0,
    query: (q) => q.from({ tag: collections.tags }).orderBy(({ tag }) => tag.name),
  }),
  transactions: createLiveQueryCollection({
    id: `${id}:view:transactions`,
    startSync: true,
    gcTime: 0,
    query: (q) =>
      q
        .from({ item: collections.transactions })
        .orderBy(({ item }) => item.date, "desc")
        .orderBy(({ item }) => item.createdAt, "desc"),
  }),
  budgets: createLiveQueryCollection({
    id: `${id}:view:budgets`,
    startSync: true,
    gcTime: 0,
    query: (q) => q.from({ budget: collections.budgets }).orderBy(({ budget }) => budget.createdAt),
  }),
});

const cache = new WeakMap<Space, ReturnType<typeof createViews>>();
export function viewsOf(space: Space) {
  const views = cache.get(space) ?? createViews(space);
  cache.set(space, views);
  return views;
}

/** Encerra as consultas de um espaço. Vem antes de fechar o espaço, porque elas leem dele. */
export async function closeViews(space: Space) {
  const views = cache.get(space);
  cache.delete(space);
  await Promise.all(Object.values(views ?? {}).map((view) => view.cleanup()));
}
