import { createCollection, createTransaction, type Collection } from "@tanstack/db";
import { startOfflineExecutor, WebLocksLeader, type OfflineExecutor } from "@tanstack/offline-transactions";
import { createStore } from "@tanstack/react-store";

import { TABLE_NAMES, type TableName, type Tables } from "../domain/types";
import type { Cloud } from "./cloud";
import { memoryDisk, openDisk, openOutbox, outboxName, type Change, type Disk } from "./disk";

export type Status = "local" | "connecting" | "synced" | "offline" | "expired";

export type Collections = { [Name in TableName]: Collection<Tables[Name], string> };

type Writer = { apply: (changes: readonly Change[]) => void };

/** Os campos virtuais (`$synced`, `$key`…) que o TanStack DB põe nas linhas não vão ao disco nem ao servidor. */
const plain = <Row extends object>(row: Row) =>
  Object.fromEntries(Object.entries(row).filter(([field]) => !field.startsWith("$"))) as Row;

function createTable<Name extends TableName>(spaceId: string, table: Name, rows: readonly Tables[Name][]) {
  let writer: Writer | undefined;
  const collection = createCollection<Tables[Name], string>({
    id: `${spaceId}:${table}`,
    getKey: (row) => row.id,
    startSync: true,
    gcTime: 0,
    sync: {
      rowUpdateMode: "full",
      sync: ({ begin, write, commit, markReady }) => {
        const present = new Set(rows.map((row) => row.id));
        begin();
        for (const value of rows) write({ type: "insert", value });
        void commit();
        markReady();
        writer = {
          apply: (changes) => {
            begin();
            for (const change of changes) {
              if (change.table !== table) continue;
              const value = change.value as Tables[Name] | null;
              if (value === null) {
                if (present.delete(change.id)) write({ type: "delete", key: change.id });
              } else {
                write({ type: present.has(change.id) ? "update" : "insert", value });
                present.add(change.id);
              }
            }
            void commit();
          },
        };
        return () => {
          writer = undefined;
        };
      },
    },
  });
  return { collection, apply: (changes: readonly Change[]) => writer?.apply(changes) };
}

/**
 * Os dados de uma pessoa neste aparelho. A tela lê das coleções, que nascem cheias com o que está no disco. Uma escrita
 * aparece na hora (camada otimista do TanStack DB), entra na fila durável e sobe; a confirmação volta pelo mesmo
 * caminho das mudanças de outros aparelhos, e só então a camada otimista sai.
 */
export class Space {
  readonly status = createStore<Status>("connecting");
  /** Escritas que ainda não chegaram ao servidor. */
  readonly pending = createStore(0);
  readonly collections: Collections;
  readonly #tables: { [Name in TableName]: ReturnType<typeof createTable<Name>> };
  readonly #disk: Disk;
  readonly #channel: BroadcastChannel | undefined;
  #cursor: number;
  #waiting: { rev: number; resolve: () => void }[] = [];
  #executor: OfflineExecutor | undefined;
  #cloud: Promise<Cloud> | undefined;
  #stops: (() => void)[] = [];

  private constructor(
    readonly id: string,
    readonly kind: "guest" | "user",
    disk: Disk,
    snapshot: Awaited<ReturnType<Disk["load"]>>
  ) {
    this.#disk = disk;
    this.#cursor = snapshot.cursor;
    this.#tables = {
      tags: createTable(id, "tags", snapshot.tags),
      transactions: createTable(id, "transactions", snapshot.transactions),
      budgets: createTable(id, "budgets", snapshot.budgets),
    };
    this.collections = {
      tags: this.#tables.tags.collection,
      transactions: this.#tables.transactions.collection,
      budgets: this.#tables.budgets.collection,
    };
    if (kind === "guest") {
      this.status.setState(() => "local");
      // Sem servidor para avisar as outras abas, uma conta a outra o que mudou.
      this.#channel = typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel(id);
      this.#channel?.addEventListener("message", ({ data }: MessageEvent<Change[]>) => this.#show(data));
    }
  }

  static async open(id: string, kind: "guest" | "user") {
    const disk = await openDisk(id).catch(memoryDisk);
    return new Space(id, kind, disk, await disk.load());
  }

  #show(changes: readonly Change[]) {
    for (const name of TABLE_NAMES) {
      const own = changes.filter((change) => change.table === name);
      if (own.length > 0) this.#tables[name].apply(own);
    }
  }

  /**
   * Recebe o que mudou no servidor depois do cursor. O disco pode ficar para trás: na próxima abertura o mesmo trecho
   * desce de novo.
   */
  receive(changes: readonly Change[], cursor: number) {
    if (cursor <= this.#cursor) return;
    this.#show(changes);
    this.#cursor = cursor;
    this.#waiting = this.#waiting.filter(({ rev, resolve }) => {
      if (rev > cursor) return true;
      resolve();
      return false;
    });
    void this.#disk.write(changes, cursor).catch(() => undefined);
  }

  get cursor() {
    return this.#cursor;
  }

  /** Espera as mudanças até `rev` chegarem às coleções. */
  reached(rev: number) {
    if (rev <= this.#cursor) return Promise.resolve();
    return new Promise<void>((resolve) => this.#waiting.push({ rev, resolve }));
  }

  /** Liga o espaço à conta. O cliente do Convex só é baixado aqui, depois de a tela já ter os dados. */
  connect(load: () => Promise<Cloud>) {
    if (this.kind === "guest" || this.#cloud) return;
    this.#cloud = load();
    this.#cloud.then(
      (cloud) => this.#stops.push(cloud.start(this)),
      () => this.status.setState(() => "offline")
    );
    const outbox = openOutbox(this.id);
    this.#stops.push(() => outbox.close());
    this.#executor = startOfflineExecutor({
      collections: this.collections,
      storage: outbox,
      // Uma trava por conta: outra aba com outra conta tem a própria fila.
      leaderElection: WebLocksLeader.isSupported() ? new WebLocksLeader(outboxName(this.id)) : undefined,
      mutationFns: {
        push: async ({ transaction, idempotencyKey }) => {
          const cloud = await this.#cloud!;
          const rev = await cloud.push(changesOf(transaction.mutations), idempotencyKey);
          await this.reached(rev);
        },
      },
    });
  }

  /**
   * Aplica uma escrita. Resolve quando ela está salva (no servidor, ou no aparelho para quem usa sem conta) e rejeita
   * se o servidor a recusou, com a tela já de volta ao que era.
   */
  async mutate(write: (collections: Collections) => void) {
    if (this.kind === "guest") {
      const transaction = createTransaction({
        autoCommit: false,
        mutationFn: async ({ transaction: pending }) => {
          const changes = changesOf(pending.mutations);
          await this.#disk.write(changes);
          this.#show(changes);
          this.#channel?.postMessage(changes);
        },
      });
      transaction.mutate(() => write(this.collections));
      await transaction.commit();
      return;
    }
    // A fila precisa saber se esta aba é a que grava; leva milissegundos e só na abertura.
    await this.#executor!.waitForInit().catch(() => undefined);
    const transaction = this.#executor!.createOfflineTransaction({ mutationFnName: "push", autoCommit: false });
    transaction.mutate(() => write(this.collections));
    this.pending.setState((count) => count + 1);
    try {
      await transaction.commit();
    } finally {
      this.pending.setState((count) => count - 1);
    }
  }

  /** Quantas escritas ainda estão só neste aparelho, contando as de antes de recarregar. */
  async unsent() {
    return this.#executor ? (await this.#executor.peekOutbox().catch(() => [])).length : 0;
  }

  /** Sobe registros prontos em lotes, como os de quem usava sem conta. As chaves fixas deixam repetir sem duplicar. */
  async import(changes: readonly Change[], key: string) {
    const cloud = await this.#cloud!;
    const size = 200;
    let rev = 0;
    for (let start = 0; start < changes.length; start += size)
      rev = await cloud.push(changes.slice(start, start + size), `${key}:${start}`);
    await this.reached(rev);
  }

  async close() {
    this.#executor?.dispose();
    for (const stop of this.#stops) stop();
    this.#channel?.close();
    this.#disk.close();
    await Promise.all(TABLE_NAMES.map((name) => this.collections[name].cleanup()));
  }
}

type Mutation = { type: string; key: unknown; modified: object; collection: { id: string } };

export function changesOf(mutations: readonly Mutation[]): Change[] {
  return mutations.map(({ type, key, modified, collection }) => ({
    table: collection.id.slice(collection.id.lastIndexOf(":") + 1),
    id: String(key),
    value: type === "delete" ? null : plain(modified),
  })) as Change[];
}
