import { MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v, type Infer } from "convex/values";

import { isDay, LIMITS } from "../src/domain/limits";
import { components, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { budgetFields, tagFields, transactionFields } from "./schema";

export const PAGE_SIZE = 500;
export const MAX_OPS = 200;
export const MAX_ROWS = 50_000;
const REMEMBERED_KEYS = 40;
const PURGE_BATCH = 500;

const TABLES = ["tags", "transactions", "budgets"] as const;
type Table = (typeof TABLES)[number];

const limiter = new RateLimiter(components.rateLimiter, {
  push: { kind: "token bucket", rate: 240, period: MINUTE, capacity: 120 },
});

const op = v.union(
  v.object({ table: v.literal("tags"), id: v.string(), value: v.union(v.null(), v.object(tagFields)) }),
  v.object({
    table: v.literal("transactions"),
    id: v.string(),
    value: v.union(v.null(), v.object(transactionFields)),
  }),
  v.object({
    table: v.literal("budgets"),
    id: v.string(),
    value: v.union(v.null(), v.object(budgetFields)),
  })
);
export type Op = Infer<typeof op>;

/** Erro que repetir não resolve: o aparelho desfaz a mudança em vez de tentar de novo. */
const reject = (message: string) => new ConvexError({ code: "REJECTED", message });

async function requireUserId(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new ConvexError({ code: "UNAUTHENTICATED", message: "Entre na sua conta." });
  return identity.subject;
}

const ID = /^[A-Za-z0-9_-]{8,64}$/;

function check(condition: boolean, message: string) {
  if (!condition) throw reject(message);
}

const isCents = (value: number) => Number.isInteger(value) && value > 0 && value <= LIMITS.cents;
const isText = (value: string, max: number) => value.trim().length > 0 && value.length <= max;

function checkTagIds(tagIds: readonly string[]) {
  check(tagIds.length <= LIMITS.tagsPerItem && tagIds.every((id) => ID.test(id)), "Rótulos inválidos.");
}

/** Os limites que os tipos não dizem. O aparelho confere o mesmo antes, mas quem decide é o servidor. */
function validate(operation: Op) {
  check(ID.test(operation.id), "Identificador inválido.");
  if (operation.value === null) return;
  if (operation.table === "tags") {
    check(isText(operation.value.name, LIMITS.tagName), "Nome de rótulo inválido.");
    check(/^[a-z]{2,20}$/.test(operation.value.color), "Cor inválida.");
  } else if (operation.table === "transactions") {
    const { value } = operation;
    check(isText(value.title, LIMITS.title), "Título inválido.");
    check(value.notes.length <= LIMITS.notes, "Anotação longa demais.");
    check(isCents(value.amountCents), "Valor inválido.");
    check(isDay(value.date), "Data inválida.");
    checkTagIds(value.tagIds);
  } else {
    const { value } = operation;
    check(isText(value.name, LIMITS.budgetName), "Nome de orçamento inválido.");
    check(isCents(value.limitCents), "Limite inválido.");
    checkTagIds(value.tagIds);
    if (value.range)
      check(
        isDay(value.range.start) && isDay(value.range.end) && value.range.start <= value.range.end,
        "Período inválido."
      );
  }
}

const headOf = (ctx: QueryCtx | MutationCtx, userId: string) =>
  ctx.db
    .query("heads")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();

const findRow = (ctx: MutationCtx, table: Table, userId: string, rowId: string) =>
  ctx.db
    .query(table)
    .withIndex("by_user_row", (q) => q.eq("userId", userId).eq("rowId", rowId))
    .unique();

/** Um id apagado em duas tabelas deixa uma marca em cada. */
async function findTombstone(ctx: MutationCtx, table: Table, userId: string, rowId: string) {
  const found = await ctx.db
    .query("tombstones")
    .withIndex("by_user_row", (q) => q.eq("userId", userId).eq("rowId", rowId))
    .take(TABLES.length);
  return found.find((row) => row.table === table);
}

/**
 * Tudo o que mudou depois de `since`, em ordem. Uma tabela que enche a página limita o avanço de todas ao último `rev`
 * que ela entregou: assim o aparelho nunca pula uma linha, e chama de novo a partir de `cursor`.
 */
export const changes = query({
  args: { since: v.number() },
  handler: async (ctx, { since }) => {
    const userId = await requireUserId(ctx);
    const after = (table: Table | "tombstones") =>
      ctx.db
        .query(table)
        .withIndex("by_user_rev", (q) => q.eq("userId", userId).gt("rev", since))
        .take(PAGE_SIZE);
    const [tags, transactions, budgets, tombstones] = (await Promise.all([
      after("tags"),
      after("transactions"),
      after("budgets"),
      after("tombstones"),
    ])) as [Doc<"tags">[], Doc<"transactions">[], Doc<"budgets">[], Doc<"tombstones">[]];
    const pages = [tags, transactions, budgets, tombstones];
    const full = pages.filter((page) => page.length === PAGE_SIZE).map((page) => page.at(-1)!.rev);
    const last = Math.max(since, ...pages.map((page) => page.at(-1)?.rev ?? since));
    const cursor = full.length > 0 ? Math.min(...full) : last;
    const strip = <T extends Doc<Table>>(rows: T[]) =>
      rows
        .filter((row) => row.rev <= cursor)
        .map(({ _id, _creationTime, userId: _userId, rev: _rev, rowId, ...fields }) => ({
          id: rowId,
          ...fields,
        }));
    return {
      cursor,
      done: full.length === 0,
      tags: strip(tags),
      transactions: strip(transactions),
      budgets: strip(budgets),
      deleted: tombstones.filter((row) => row.rev <= cursor).map(({ table, rowId }) => ({ table, id: rowId })),
    };
  },
});

/** Aplica um lote do aparelho numa transação só e devolve o `rev` em que ele aparece em `changes`. */
export const push = mutation({
  args: { key: v.string(), ops: v.array(op) },
  handler: async (ctx, { key, ops }) => {
    const userId = await requireUserId(ctx);
    check(ops.length <= MAX_OPS, "Lote grande demais.");
    check(key.length <= 100, "Chave inválida.");
    const head = await headOf(ctx, userId);
    if (head?.closed) throw new ConvexError({ code: "UNAUTHENTICATED", message: "Esta conta foi excluída." });
    if (head?.recentKeys.includes(key)) return { rev: head.rev };
    await limiter.limit(ctx, "push", { key: userId, throws: true });
    for (const operation of ops) validate(operation);

    let rev = head?.rev ?? 0;
    let rows = head?.rows ?? 0;
    for (const { table, id, value } of ops) {
      const existing = await findRow(ctx, table, userId, id);
      if (value === null) {
        if (!existing) continue;
        rev += 1;
        rows -= 1;
        await ctx.db.delete(existing._id);
        await ctx.db.insert("tombstones", { userId, rowId: id, table, rev });
        continue;
      }
      rev += 1;
      const row = { userId, rowId: id, rev, ...value };
      if (existing) {
        await ctx.db.replace(existing._id, row as never);
        continue;
      }
      rows += 1;
      const buried = await findTombstone(ctx, table, userId, id);
      if (buried) await ctx.db.delete(buried._id);
      await ctx.db.insert(table, row);
    }
    check(rows <= MAX_ROWS, "Sua conta chegou ao limite de registros.");

    const recentKeys = [key, ...(head?.recentKeys ?? [])].slice(0, REMEMBERED_KEYS);
    if (head) await ctx.db.patch(head._id, { rev, rows, recentKeys });
    else await ctx.db.insert("heads", { userId, rev, rows, recentKeys });
    return { rev };
  },
});

/**
 * Apaga tudo o que é de uma conta excluída, em lotes para caber no limite de uma transação. Fica só a marca de que o id
 * não vale mais.
 */
export const purge = internalMutation({
  args: { userId: v.string() },
  handler: async (ctx, { userId }) => {
    const closed = { rev: 0, rows: 0, recentKeys: [], closed: true as const };
    const head = await headOf(ctx, userId);
    if (head) await ctx.db.patch(head._id, closed);
    else await ctx.db.insert("heads", { userId, ...closed });
    let deleted = 0;
    for (const table of [...TABLES, "tombstones"] as const) {
      const rows = await ctx.db
        .query(table)
        .withIndex("by_user_rev", (q) => q.eq("userId", userId))
        .take(PURGE_BATCH - deleted);
      for (const row of rows) await ctx.db.delete(row._id);
      deleted += rows.length;
      if (deleted >= PURGE_BATCH) {
        await ctx.scheduler.runAfter(0, internal.sync.purge, { userId });
        return;
      }
    }
  },
});
