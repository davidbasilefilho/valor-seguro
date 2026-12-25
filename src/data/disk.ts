import { TABLE_NAMES, type Tables } from "../domain/types";

/**
 * Cópia do espaço da pessoa no IndexedDB: uma linha por registro, para gravar só o que mudou, o cursor da sincronização
 * na mesma transação das linhas, e a fila do que ainda não subiu.
 */
export type Snapshot = { [Name in keyof Tables]: Tables[Name][] } & { cursor: number; queue: Queued[] };

export type Change = {
  [Name in keyof Tables]: { table: Name; id: string; value: Tables[Name] | null };
}[keyof Tables];

/** Um lote que sobe inteiro. A chave é a mesma em todo reenvio: o servidor não aplica duas vezes. */
export type Queued = { key: string; changes: readonly Change[] };

const META = "meta";
const QUEUE = "fila";
const CURSOR = "cursor";
const VERSION = 1;
const STORES = [...TABLE_NAMES, META];
const databaseName = (spaceId: string) => `valor-seguro:${spaceId}`;

const request = <T>(source: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    source.onsuccess = () => resolve(source.result);
    source.onerror = () => reject(source.error);
  });

const settled = (transaction: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = transaction.onabort = () => reject(transaction.error);
  });

export type Disk = {
  /** As outras abas veem o mesmo disco. */
  readonly shared: boolean;
  readonly load: () => Promise<Snapshot>;
  /** Com `cursor`, só grava se o disco ainda não passou dele: outra aba pode ter recebido mais. */
  readonly write: (changes: readonly Change[], cursor?: number) => Promise<void>;
  /** Guarda lotes no fim da fila, todos ou nenhum. */
  readonly enqueue: (items: readonly Queued[]) => Promise<void>;
  readonly next: () => Promise<Queued | undefined>;
  readonly dequeue: (key: string) => Promise<void>;
  readonly close: () => void;
};

export async function openDisk(spaceId: string): Promise<Disk> {
  const opening = indexedDB.open(databaseName(spaceId), VERSION);
  opening.onupgradeneeded = () => {
    for (const name of TABLE_NAMES) opening.result.createObjectStore(name, { keyPath: "id" });
    opening.result.createObjectStore(META);
    opening.result.createObjectStore(QUEUE, { autoIncrement: true }).createIndex("key", "key", { unique: true });
  };
  const database = await request(opening);
  // Outra aba saiu da conta e quer apagar o banco: segurar a conexão a deixaria esperando.
  database.onversionchange = () => database.close();
  const change = async (stores: string[], apply: (transaction: IDBTransaction) => void) => {
    const transaction = database.transaction(stores, "readwrite");
    const done = settled(transaction);
    apply(transaction);
    await done;
  };
  return {
    shared: true,
    load: async () => {
      const transaction = database.transaction([...STORES, QUEUE]);
      const all = (name: string) => request(transaction.objectStore(name).getAll());
      const [tags, transactions, budgets, queue, cursor] = await Promise.all([
        all("tags"),
        all("transactions"),
        all("budgets"),
        all(QUEUE),
        request(transaction.objectStore(META).get(CURSOR)),
      ]);
      return { tags, transactions, budgets, queue, cursor: cursor ?? 0 };
    },
    write: (changes, cursor) =>
      change(STORES, (transaction) => {
        const meta = transaction.objectStore(META);
        const apply = () => {
          for (const { table, id, value } of changes) {
            const store = transaction.objectStore(table);
            if (value === null) store.delete(id);
            else store.put(value);
          }
        };
        if (cursor === undefined) return apply();
        const saved = meta.get(CURSOR);
        saved.onsuccess = () => {
          if (cursor <= (saved.result ?? 0)) return;
          apply();
          meta.put(cursor, CURSOR);
        };
      }),
    enqueue: (items) =>
      change([QUEUE], (transaction) => {
        for (const item of items) transaction.objectStore(QUEUE).add(item);
      }),
    next: async () => (await request(database.transaction(QUEUE).objectStore(QUEUE).openCursor()))?.value,
    dequeue: (key) =>
      change([QUEUE], (transaction) => {
        const store = transaction.objectStore(QUEUE);
        const found = store.index("key").getKey(key);
        found.onsuccess = () => {
          if (found.result !== undefined) store.delete(found.result);
        };
      }),
    close: () => database.close(),
  };
}

/** Usado quando o navegador nega o IndexedDB: o app funciona e sincroniza, mas nada sobrevive à aba. */
export function memoryDisk(): Disk {
  let queue: Queued[] = [];
  return {
    shared: false,
    load: () => Promise.resolve({ tags: [], transactions: [], budgets: [], queue: [], cursor: 0 }),
    write: () => Promise.resolve(),
    enqueue: async (items) => {
      queue = [...queue, ...items];
    },
    next: () => Promise.resolve(queue[0]),
    dequeue: async (key) => {
      queue = queue.filter((item) => item.key !== key);
    },
    close: () => {},
  };
}

/** O que está guardado de um espaço que não está aberto. */
export async function peekDisk(spaceId: string): Promise<Snapshot | null> {
  try {
    const disk = await openDisk(spaceId);
    try {
      return await disk.load();
    } finally {
      disk.close();
    }
  } catch {
    return null;
  }
}

/** Apaga tudo o que é daquele espaço neste aparelho. */
export async function eraseSpace(spaceId: string) {
  await request(indexedDB.deleteDatabase(databaseName(spaceId)));
}
