import { createCollection, createTransaction, type Collection } from "@tanstack/db";
import { createStore } from "@tanstack/react-store";

import { TABLE_NAMES, type TableName, type Tables } from "../domain/types";
import type { Cloud } from "./cloud";
import { memoryDisk, openDisk, type Change, type Disk, type Queued, type Snapshot } from "./disk";
import { backoff, networkOr } from "./wait";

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

/** O servidor recusou a mudança, e repetir não resolve. A mensagem vai para a tela. */
export class Rejected extends Error {}

/** O que uma aba conta às outras do mesmo espaço. */
type Message =
  | { type: "saved"; changes: readonly Change[] }
  | { type: "queued"; items: readonly Queued[] }
  | { type: "settled"; key: string; outcome: Outcome };
type Outcome = { rev: number } | { rejected: string };
type Waiter = { promise: Promise<void>; resolve: (rev: number) => void; reject: (error: Error) => void };

const BATCH = 200;

/**
 * Os dados de uma pessoa neste aparelho. A tela lê das coleções, que nascem cheias com o que está no disco. Uma escrita
 * aparece na hora (camada otimista do TanStack DB), entra na fila do disco e sobe; a confirmação volta pelo mesmo
 * caminho das mudanças de outros aparelhos, e só então a camada otimista sai.
 *
 * Qualquer aba grava na fila; quem envia é uma só, a que tem a trava. Quando ela fecha, a próxima assume.
 */
export class Space {
  readonly status = createStore<Status>("connecting");
  /** Escritas que ainda não chegaram ao servidor, as de outras abas e as de antes de recarregar inclusive. */
  readonly pending = createStore(0);
  readonly collections: Collections;
  /** Avisa de uma recusa que nenhuma chamada desta aba está esperando. */
  onRejected: (message: string) => void = () => {};
  readonly #tables: { [Name in TableName]: ReturnType<typeof createTable<Name>> };
  readonly #disk: Disk;
  readonly #channel: BroadcastChannel | undefined;
  #cursor: number;
  #waiting: { rev: number; resolve: () => void }[] = [];
  readonly #unsettled = new Map<string, Waiter>();
  #unsaved: Change[] = [];
  #saving: Promise<void> = Promise.resolve();
  #cloud: Promise<Cloud> | undefined;
  #stops: (() => void)[] = [];
  #closed = false;
  readonly #closing = Promise.withResolvers<undefined>();
  #wake = () => {};

  private constructor(
    readonly id: string,
    readonly kind: "guest" | "user",
    disk: Disk,
    snapshot: Snapshot,
    channel: BroadcastChannel | undefined
  ) {
    this.#disk = disk;
    this.#channel = channel;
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
    if (kind === "guest") this.status.setState(() => "local");
    this.#restore(snapshot.queue);
  }

  static async open(id: string, kind: "guest" | "user") {
    const disk = await openDisk(id).catch(memoryDisk);
    const channel = disk.shared && typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(id) : undefined;
    // Escuta antes de ler o disco: o que outra aba contar no meio do caminho espera a vez.
    const early: Message[] = [];
    let hear: (message: Message) => void = (message) => early.push(message);
    channel?.addEventListener("message", ({ data }: MessageEvent<Message>) => hear(data));
    const space = new Space(id, kind, disk, await disk.load(), channel);
    hear = (message) => space.#hear(message);
    for (const message of early) space.#hear(message);
    return space;
  }

  #hear(message: Message) {
    if (this.#closed) return;
    if (message.type === "saved") this.#show(message.changes);
    else if (message.type === "queued") {
      this.#restore(message.items);
      this.#wake();
    } else this.#settle(message.key, message.outcome);
  }

  #tell(message: Message) {
    this.#channel?.postMessage(message);
  }

  #show(changes: readonly Change[]) {
    for (const name of TABLE_NAMES) {
      const own = changes.filter((change) => change.table === name);
      if (own.length > 0) this.#tables[name].apply(own);
    }
  }

  /** Recebe o que mudou no servidor depois do cursor. */
  receive(changes: readonly Change[], cursor: number) {
    if (cursor <= this.#cursor) return;
    this.#show(changes);
    this.#cursor = cursor;
    this.#waiting = this.#waiting.filter(({ rev, resolve }) => {
      if (rev > cursor) return true;
      resolve();
      return false;
    });
    this.#unsaved.push(...changes);
    this.#saving = this.#saving.then(() => this.#save());
  }

  /** O cursor do disco nunca passa do que está gravado: o que falhou vai junto na próxima vez. */
  async #save() {
    const changes = this.#unsaved;
    this.#unsaved = [];
    try {
      await this.#disk.write(changes, this.#cursor);
    } catch {
      this.#unsaved = [...changes, ...this.#unsaved];
    }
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
    this.#cloud = this.#load(load);
    void this.#follow(this.#cloud);
    if (!this.#disk.shared || !("locks" in navigator)) return void this.#send().catch(() => undefined);
    const abort = new AbortController();
    this.#stops.push(() => abort.abort());
    navigator.locks.request(`fila:${this.id}`, { signal: abort.signal }, () => this.#send()).catch(() => undefined);
  }

  async #follow(loading: Promise<Cloud>) {
    // `#load` só desiste quando o espaço fecha.
    const cloud = await loading.catch(() => null);
    if (cloud && !this.#closed) this.#stops.push(cloud.start(this));
  }

  async #load(load: () => Promise<Cloud>) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await load();
      } catch (error) {
        if (this.#closed) throw error;
        this.status.setState(() => "offline");
        await this.#pause(attempt);
      }
    }
  }

  /** Espera antes de tentar de novo; fechar o espaço encerra a espera, para a trava não ficar presa. */
  #pause(attempt: number) {
    return Promise.race([networkOr(backoff(attempt)), this.#closing.promise]);
  }

  /** Envia a fila em ordem, um lote por vez, até o espaço fechar. Só uma recusa do servidor tira um lote sem ele subir. */
  async #send() {
    const cloud = await this.#cloud!;
    for (let attempt = 0; !this.#closed;) {
      const woken = new Promise<void>((resolve) => {
        this.#wake = resolve;
      });
      try {
        const item = await this.#disk.next();
        if (!item) {
          await woken;
          continue;
        }
        const answer = cloud.push(item.changes, item.key).then(
          (rev): Outcome => ({ rev }),
          (error: unknown): Outcome => {
            if (error instanceof Rejected) return { rejected: error.message };
            throw error;
          }
        );
        const outcome = await Promise.race([answer, this.#closing.promise]);
        if (this.#closed || !outcome) return;
        await this.#disk.dequeue(item.key);
        this.#tell({ type: "settled", key: item.key, outcome });
        this.#settle(item.key, outcome);
        attempt = 0;
      } catch {
        if (this.#closed) return;
        await this.#pause(attempt++);
      }
    }
  }

  /** Acompanha um lote da fila até o servidor confirmar e a confirmação chegar às coleções. */
  #track(key: string) {
    const { promise: answered, resolve, reject } = Promise.withResolvers<number>();
    const promise = answered.then((rev) => this.reached(rev));
    // Uma recusa pode chegar antes de alguém esperar por ela.
    promise.catch(() => undefined);
    this.#unsettled.set(key, { promise, resolve, reject });
    this.#count();
    return promise;
  }

  #settle(key: string, outcome: Outcome) {
    const waiter = this.#unsettled.get(key);
    if (!waiter) return;
    this.#unsettled.delete(key);
    this.#count();
    if ("rev" in outcome) waiter.resolve(outcome.rev);
    else waiter.reject(new Rejected(outcome.rejected));
  }

  #count() {
    this.pending.setState(() => this.#unsettled.size);
  }

  /** Mostra o que está na fila e não nasceu nesta aba, ou nasceu antes de ela recarregar. */
  #restore(items: readonly Queued[]) {
    for (const { key, changes } of items) if (!this.#unsettled.has(key)) this.#showUntil(changes, this.#track(key));
  }

  /** Mostra mudanças na camada otimista enquanto `done` não resolve; se ele rejeitar, elas saem da tela com um aviso. */
  #showUntil(changes: readonly Change[], done: Promise<void>) {
    done.catch((error: Error) => this.onRejected(error.message));
    const transaction = createTransaction({ autoCommit: false, mutationFn: () => done });
    transaction.mutate(() => {
      for (const { table, id, value } of changes) {
        const collection = this.collections[table] as unknown as Collection<{ id: string }, string>;
        if (value === null) {
          if (collection.has(id)) collection.delete(id);
        } else if (collection.has(id)) collection.update(id, (row) => void Object.assign(row, value));
        else collection.insert(value);
      }
    });
    transaction.commit().catch(() => undefined);
  }

  /**
   * Aplica uma escrita. Resolve quando ela está salva (no servidor, ou no aparelho para quem usa sem conta) e rejeita
   * se o servidor a recusou ou o aparelho não conseguiu guardar, com a tela já de volta ao que era.
   */
  async mutate(write: (collections: Collections) => void) {
    const transaction = createTransaction({
      autoCommit: false,
      mutationFn: async ({ transaction: { mutations } }) => {
        const changes = changesOf(mutations);
        if (this.kind === "guest") await this.#keep(changes);
        else await Promise.all(await this.#enqueue([{ key: crypto.randomUUID(), changes }]));
      },
    });
    transaction.mutate(() => write(this.collections));
    await transaction.commit();
  }

  async #keep(changes: readonly Change[]) {
    await this.#disk.write(changes);
    this.#show(changes);
    this.#tell({ type: "saved", changes });
  }

  /** Guarda lotes na fila, todos ou nenhum, e devolve a confirmação de cada um. */
  async #enqueue(items: readonly Queued[]) {
    const confirmed = items.map(({ key }) => this.#track(key));
    try {
      await this.#disk.enqueue(items);
    } catch (error) {
      for (const { key } of items) this.#unsettled.delete(key);
      this.#count();
      throw error;
    }
    this.#tell({ type: "queued", items });
    this.#wake();
    return confirmed;
  }

  /**
   * Traz muitos registros de uma vez, como os de quem usava sem conta. Resolve quando eles estão guardados: na fila do
   * disco, que sobrevive a fechar o app, ou no servidor se não há disco.
   */
  async import(changes: readonly Change[]) {
    const items = Array.from({ length: Math.ceil(changes.length / BATCH) }, (_, index) => ({
      key: crypto.randomUUID(),
      changes: changes.slice(index * BATCH, (index + 1) * BATCH),
    }));
    const confirmed = await this.#enqueue(items);
    for (const [index, item] of items.entries()) this.#showUntil(item.changes, confirmed[index]!);
    if (!this.#disk.shared) await Promise.all(confirmed);
  }

  async close() {
    this.#closed = true;
    this.#closing.resolve(undefined);
    this.#wake();
    for (const stop of this.#stops) stop();
    this.#channel?.close();
    await this.#saving;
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
