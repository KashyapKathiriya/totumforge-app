import { IndexeddbPersistence, clearDocument } from "y-indexeddb";
import * as Y from "yjs";
import type { AppKind, Collab, Copies, DocInfo, SavedDocument, Session, Transport } from "./contract";
import { readSecret, viewSecret } from "./keys";
import { openSession, type SessionHost } from "./session";

export type * from "./contract";

const INDEX = "documents";
const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** The list of documents, in one small database. Each document's content has a database of its own. */
function createIndex(name: string) {
  let opened: Promise<IDBDatabase> | null = null;
  const database = () =>
    (opened ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(INDEX, { keyPath: "id" });
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close();
          opened = null;
        };
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
    }));
  const store = async (mode: IDBTransactionMode) => (await database()).transaction(INDEX, mode).objectStore(INDEX);
  return {
    all: async () => done<DocInfo[]>((await store("readonly")).getAll()),
    get: async (id: string) => done<DocInfo | undefined>((await store("readonly")).get(id)),
    put: async (info: DocInfo) => void (await done((await store("readwrite")).put(info))),
    delete: async (id: string) => void (await done((await store("readwrite")).delete(id))),
  };
}

export function createCollab({
  transport,
  copies,
  database = "totumforge-collab",
}: {
  transport: Transport;
  copies?: Copies;
  database?: string;
}): Collab {
  const index = createIndex(database);
  const content = (id: string) => `${database}-${id}`;
  const host: SessionHost = {
    transport,
    copies,
    persist: (id, doc) => {
      const stored = new IndexeddbPersistence(content(id), doc);
      return { origin: stored, whenLoaded: stored.whenSynced, destroy: () => stored.destroy() };
    },
    save: index.put,
    tabs: typeof BroadcastChannel === "undefined" ? undefined : (id) => new BroadcastChannel(content(id)),
  };
  const open = async (id: string): Promise<Session> => {
    const info = await index.get(id);
    if (!info) throw new Error("This document is no longer on this device.");
    return openSession(info, host);
  };
  const remove = async (id: string) => {
    await index.delete(id);
    await clearDocument(content(id));
  };

  /** Runs with a document's saved content loaded, then lets it go. */
  const withContent = async <T>(id: string, act: (doc: Y.Doc) => T) => {
    const doc = new Y.Doc();
    const stored = new IndexeddbPersistence(content(id), doc);
    try {
      await stored.whenSynced;
      return act(doc);
    } finally {
      await stored.destroy();
      doc.destroy();
    }
  };

  return {
    exportAll: async () => {
      const out: SavedDocument[] = [];
      for (const info of await index.all()) out.push({ info, state: await withContent(info.id, (doc) => Y.encodeStateAsUpdate(doc)) });
      return out;
    },
    /**
     * Adds documents from a backup. One that is here already and differs is added beside it, without its
     * sharing link, unless `replace` is set. Returns the old and new ID of each copy.
     */
    importAll: async (documents: SavedDocument[], { replace = false } = {}) => {
      const moved = new Map<string, string>();
      for (const { info, state } of documents) {
        let next = info;
        if (await index.get(info.id)) {
          if (replace) await clearDocument(content(info.id));
          else {
            const here = await withContent(info.id, (doc) => Y.encodeStateAsUpdate(doc));
            if (here.length === state.length && here.every((byte, i) => byte === state[i])) continue;
            const id = crypto.randomUUID();
            moved.set(info.id, id);
            next = { id, kind: info.kind, title: info.title, updated: info.updated, role: "edit", synced: true };
          }
        }
        await withContent(next.id, (doc) => Y.applyUpdate(doc, state));
        await index.put(next);
      }
      return moved;
    },
    list: async (kind?: AppKind) => (await index.all()).filter((d) => !kind || d.kind === kind).sort((a, b) => b.updated - a.updated),
    create: async (kind, title = kind === "board" ? "Untitled board" : "Untitled document") => {
      const info: DocInfo = { id: crypto.randomUUID(), kind, title, updated: Date.now(), role: "edit", synced: true };
      await index.put(info);
      return info;
    },
    open,
    join: async (kind, secret) => {
      const keys = await readSecret(secret);
      // A link opened before leads to the same copy. An edit link upgrades a view-only one.
      const view = viewSecret(secret);
      const known = (await index.all()).find((d) => d.secret && viewSecret(d.secret) === view);
      if (known) {
        const upgraded = keys.role === "edit" && known.role === "view" ? { ...known, secret, role: "edit" as const } : known;
        await index.put(upgraded);
        return upgraded;
      }
      const info: DocInfo = {
        id: crypto.randomUUID(),
        kind,
        title: kind === "board" ? "Shared board" : "Shared document",
        updated: Date.now(),
        role: keys.role,
        secret,
        synced: false,
      };
      await index.put(info);
      return info;
    },
    rename: async (id, title) => {
      const session = await open(id);
      session.setTitle(title);
      await session.close();
    },
    remove,
    eraseAll: async () => {
      for (const { id } of await index.all()) await remove(id);
    },
  };
}
