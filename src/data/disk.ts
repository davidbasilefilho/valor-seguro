import type { StorageAdapter } from "@tanstack/offline-transactions";

import { TABLE_NAMES, type Tables } from "../domain/types";

/**
 * Cópia do espaço da pessoa no IndexedDB: uma linha por registro, para gravar só o que mudou, e o cursor da
 * sincronização na mesma transação das linhas.
 */
export type Snapshot = { [Name in keyof Tables]: Tables[Name][] } & { cursor: number };

export type Change = {
  [Name in keyof Tables]: { table: Name; id: string; value: Tables[Name] | null };
}[keyof Tables];

const META = "meta";
const CURSOR = "cursor";
const VERSION = 1;
export const databaseName = (spaceId: string) => `valor-seguro:${spaceId}`;
export const outboxName = (spaceId: string) => `valor-seguro-fila:${spaceId}`;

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
  readonly load: () => Promise<Snapshot>;
  readonly write: (changes: readonly Change[], cursor?: number) => Promise<void>;
  readonly close: () => void;
};

export async function openDisk(spaceId: string): Promise<Disk> {
  const opening = indexedDB.open(databaseName(spaceId), VERSION);
  opening.onupgradeneeded = () => {
    for (const name of TABLE_NAMES) opening.result.createObjectStore(name, { keyPath: "id" });
    opening.result.createObjectStore(META);
  };
  const database = await request(opening);
  // Outra aba saiu da conta e quer apagar o banco: segurar a conexão a deixaria esperando.
  database.onversionchange = () => database.close();
  return {
    load: async () => {
      const transaction = database.transaction([...TABLE_NAMES, META]);
      const all = (name: string) => request(transaction.objectStore(name).getAll());
      const [tags, transactions, budgets, cursor] = await Promise.all([
        all("tags"),
        all("transactions"),
        all("budgets"),
        request(transaction.objectStore(META).get(CURSOR)),
      ]);
      return { tags, transactions, budgets, cursor: cursor ?? 0 };
    },
    write: async (changes, cursor) => {
      const transaction = database.transaction([...TABLE_NAMES, META], "readwrite");
      const done = settled(transaction);
      for (const { table, id, value } of changes) {
        const store = transaction.objectStore(table);
        if (value === null) store.delete(id);
        else store.put(value);
      }
      if (cursor !== undefined) transaction.objectStore(META).put(cursor, CURSOR);
      await done;
    },
    close: () => database.close(),
  };
}

const OUTBOX = "transactions";

/**
 * Onde o TanStack guarda as escritas que ainda não subiram. O adaptador dele não fecha a conexão, e com ela aberta o
 * navegador não apaga o banco ao sair da conta.
 */
export function openOutbox(spaceId: string): StorageAdapter & { close: () => void } {
  const opening = indexedDB.open(outboxName(spaceId), VERSION);
  opening.onupgradeneeded = () => opening.result.createObjectStore(OUTBOX);
  const database = request(opening).then((opened) => {
    opened.onversionchange = () => opened.close();
    return opened;
  });
  // Quem usa a fila recebe o erro; aqui só evita o aviso de promessa sem dono.
  database.catch(() => {});
  const write = async (change: (store: IDBObjectStore) => void) => {
    const transaction = (await database).transaction(OUTBOX, "readwrite");
    const done = settled(transaction);
    change(transaction.objectStore(OUTBOX));
    await done;
  };
  const store = async () => (await database).transaction(OUTBOX).objectStore(OUTBOX);
  return {
    get: async (key) => ((await request((await store()).get(key))) as string | undefined) ?? null,
    keys: async () => (await request((await store()).getAllKeys())) as string[],
    set: (key, value) => write((target) => void target.put(value, key)),
    delete: (key) => write((target) => void target.delete(key)),
    clear: () => write((target) => void target.clear()),
    close: () =>
      void database.then(
        (opened) => opened.close(),
        () => {}
      ),
  };
}

/** Usado quando o navegador nega o IndexedDB: o app funciona, mas nada sobrevive à aba. */
export const memoryDisk = (): Disk => ({
  load: () => Promise.resolve({ tags: [], transactions: [], budgets: [], cursor: 0 }),
  write: () => Promise.resolve(),
  close: () => {},
});

export async function eraseSpace(spaceId: string) {
  await Promise.all(
    [databaseName(spaceId), outboxName(spaceId)].map((name) => request(indexedDB.deleteDatabase(name)))
  );
}
