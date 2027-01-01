import { ChangedElsewhere, type Backend, type Table } from "./contract";

const TABLES: Table[] = ["files", "content", "versions", "meta"];

/** For tests, and for a browser that refuses to save. */
export function memoryBackend(): Backend {
  const data = Object.fromEntries(TABLES.map((table) => [table, new Map<string, unknown>()])) as Record<Table, Map<string, unknown>>;
  return {
    get: async (table, key) => structuredClone(data[table].get(key)),
    all: async (table) => structuredClone([...data[table].values()]),
    keys: async (table, prefix) => [...data[table].keys()].filter((key) => key.startsWith(prefix)),
    async write(writes, guard) {
      if (guard && !guard.holds(data[guard.table].get(guard.key))) throw new ChangedElsewhere();
      for (const { table, key, value } of writes) {
        if (value === undefined) data[table].delete(key);
        else data[table].set(key, structuredClone(value));
      }
    },
  };
}

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export function indexedDbBackend(name = "totumforge-workspace"): Backend {
  let opened: Promise<IDBDatabase> | null = null;
  const database = () =>
    (opened ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => TABLES.forEach((table) => request.result.createObjectStore(table));
      request.onsuccess = () => {
        // Erasing everything must not be held up by an open tab.
        request.result.onversionchange = () => {
          request.result.close();
          opened = null;
        };
        resolve(request.result);
      };
      request.onerror = () => {
        opened = null;
        reject(request.error);
      };
    }));
  const reading = async (table: Table) => (await database()).transaction(table).objectStore(table);
  return {
    get: async (table, key) => done((await reading(table)).get(key)),
    all: async (table) => done((await reading(table)).getAll()),
    keys: async (table, prefix) => (await done((await reading(table)).getAllKeys(IDBKeyRange.bound(prefix, `${prefix}\uffff`)))) as string[],
    async write(writes, guard) {
      if (!writes.length) return;
      const tables = writes.map((w) => w.table);
      const transaction = (await database()).transaction([...new Set(guard ? [...tables, guard.table] : tables)], "readwrite");
      const finished = new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onerror = transaction.onabort = () => reject(transaction.error);
      });
      const put = () => {
        for (const { table, key, value } of writes) {
          const store = transaction.objectStore(table);
          if (value === undefined) store.delete(key);
          else store.put(value, key);
        }
      };
      if (!guard) {
        try {
          put();
          // Without waiting for the answers, so that it also lands when the page closes now.
          transaction.commit?.();
        } catch (error) {
          // What was put before the problem must not land by itself.
          transaction.abort();
          await finished.catch(() => undefined);
          throw error;
        }
      } else {
        // No other tab can write to these tables between this read and the writes after it.
        const now = transaction.objectStore(guard.table).get(guard.key);
        let problem: unknown;
        now.onsuccess = () => {
          try {
            if (!guard.holds(now.result)) throw new ChangedElsewhere();
            put();
          } catch (error) {
            problem = error;
            transaction.abort();
          }
        };
        return finished.catch((error: unknown) => {
          throw problem ?? error;
        });
      }
      await finished;
    },
  };
}
