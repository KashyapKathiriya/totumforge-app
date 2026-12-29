/** One saved thing per screen, in IndexedDB: localStorage is too small for workbooks and decks. */
function open(database: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("book");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function bookStore<T>(database: string) {
  const run = async <R>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<R>): Promise<R> => {
    const db = await open(database);
    try {
      return await new Promise((resolve, reject) => {
        const transaction = db.transaction("book", mode);
        const request = act(transaction.objectStore("book"));
        transaction.oncomplete = () => resolve(request.result);
        transaction.onerror = transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      db.close();
    }
  };
  return {
    load: () => run<T | undefined>("readonly", (store) => store.get("open")),
    save: (value: T) => run("readwrite", (store) => store.put(value, "open")),
  };
}
