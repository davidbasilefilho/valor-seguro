import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/**
 * Campos de cada entidade que o aplicativo edita. `rowId` nasce no aparelho, para a linha existir antes de o servidor
 * responder.
 */
export const tagFields = { name: v.string(), color: v.string() };

export const transactionFields = {
  title: v.string(),
  notes: v.string(),
  kind: v.union(v.literal("expense"), v.literal("income")),
  amountCents: v.number(),
  date: v.string(),
  tagIds: v.array(v.string()),
  createdAt: v.number(),
};

export const budgetFields = {
  name: v.string(),
  limitCents: v.number(),
  tagIds: v.array(v.string()),
  /** `null` renova todo mês; com datas, vale uma vez naquele intervalo. */
  range: v.union(v.null(), v.object({ start: v.string(), end: v.string() })),
  createdAt: v.number(),
};

/** `rev` cresce a cada escrita da pessoa e nunca se repete, então "tudo depois de N" é a diferença exata. */
const synced = { userId: v.string(), rowId: v.string(), rev: v.number() };

export default defineSchema({
  tags: defineTable({ ...synced, ...tagFields })
    .index("by_user_row", ["userId", "rowId"])
    .index("by_user_rev", ["userId", "rev"]),
  transactions: defineTable({ ...synced, ...transactionFields })
    .index("by_user_row", ["userId", "rowId"])
    .index("by_user_rev", ["userId", "rev"]),
  budgets: defineTable({ ...synced, ...budgetFields })
    .index("by_user_row", ["userId", "rowId"])
    .index("by_user_rev", ["userId", "rev"]),
  /** O que foi apagado, para os outros aparelhos apagarem também. */
  tombstones: defineTable({
    ...synced,
    table: v.union(v.literal("tags"), v.literal("transactions"), v.literal("budgets")),
  })
    .index("by_user_row", ["userId", "rowId"])
    .index("by_user_rev", ["userId", "rev"]),
  heads: defineTable({
    userId: v.string(),
    rev: v.number(),
    rows: v.number(),
    /** Últimos envios aceitos: um reenvio da fila do aparelho não aplica duas vezes. */
    recentKeys: v.array(v.string()),
    /** A conta foi excluída. Um aparelho com o token ainda válido não pode escrever de novo. */
    closed: v.optional(v.literal(true)),
  }).index("by_user", ["userId"]),
});
