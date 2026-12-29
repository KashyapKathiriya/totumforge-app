/** The open workbook's bytes, in IndexedDB: localStorage is too small for them. */
export interface Stored {
  name: string;
  bytes: Uint8Array;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("totumforge-sheet", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("book");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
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
}

export const loadBook = () => run<Stored | undefined>("readonly", (store) => store.get("open"));
export const storeBook = (book: Stored) => run("readwrite", (store) => store.put(book, "open"));
