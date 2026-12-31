"use client";
import type { Lock } from "@/bridge/backup";
import { createStore } from "./store";

/**
 * Backups written to a folder the person picked, after changes. Browser folders exist in Chrome and Edge.
 * This module stays small: the backup engine loads only when a backup is due.
 */
export const FLAG = "totumforge:folder";
const WAIT = 20_000;

export interface FolderState {
  /** "paused" means the browser wants permission again, which only a click can give. */
  status: "off" | "on" | "paused" | "failed";
  folder: string;
  at: number;
  mirror: boolean;
  sealed: boolean;
}
const OFF: FolderState = { status: "off", folder: "", at: 0, mirror: false, sealed: false };
export const folderState = createStore<FolderState>(OFF);

type Ask = (how: { mode: "readwrite" }) => Promise<PermissionState>;
type Handle = FileSystemDirectoryHandle & { queryPermission?: Ask; requestPermission?: Ask };
/** A folder with no permission to ask for, such as one in the browser's own storage, can be written. */
const access = async (handle: Handle, how: "queryPermission" | "requestPermission") => (handle[how] ? handle[how]({ mode: "readwrite" }) : "granted");
interface Saved {
  handle: Handle;
  mirror: boolean;
  lock?: Lock;
  at: number;
  /** Of what was last written, so that an unchanged workspace is not written again. */
  digest: string;
}

export const canUseFolder = () => typeof window !== "undefined" && "showDirectoryPicker" in window;

function database<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open("totumforge-folder", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("folder");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const transaction = open.result.transaction("folder", mode);
      const request = act(transaction.objectStore("folder"));
      transaction.oncomplete = () => {
        open.result.close();
        resolve(request.result);
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}
const read = () => database<Saved | undefined>("readonly", (store) => store.get("saved"));
const put = (saved: Saved) => database("readwrite", (store) => store.put(saved, "saved"));

const show = (saved: Saved, status: FolderState["status"]) => folderState.set({ status, folder: saved.handle.name, at: saved.at, mirror: saved.mirror, sealed: !!saved.lock });

const folderOf = (handle: FileSystemDirectoryHandle) => ({
  async list() {
    const names: string[] = [];
    for await (const name of (handle as unknown as { keys(): AsyncIterable<string> }).keys()) names.push(name);
    return names;
  },
  // The browser writes beside the file and swaps it in when closed, so a closed tab leaves the old one whole.
  async write(name: string, data: Blob) {
    const out = await (await handle.getFileHandle(name, { create: true })).createWritable();
    await out.write(data);
    await out.close();
  },
  remove: (name: string) => handle.removeEntry(name),
});

async function mirror(handle: FileSystemDirectoryHandle) {
  const [{ workspace }, { mirrorNames, mirrorOf }] = await Promise.all([import("@/bridge/workspace"), import("@/bridge/backup")]);
  const made: { id: string; name: string; extension: string; data: BlobPart }[] = [];
  for (const file of await workspace.list()) {
    const content = await workspace.read(file.id);
    let out: { extension: string; data: BlobPart } | null = null;
    try {
      if (file.kind === "sheet") out = await sheetFile(content);
      else out = mirrorOf(file.kind, content);
    } catch {
      // A file that cannot be converted is still in the backup itself.
    }
    if (out) made.push({ id: file.id, name: file.name, ...out });
  }
  const { collab, toDocx } = await import("@/bridge/collab");
  const { yDocToProsemirrorJSON } = await import("@tiptap/y-tiptap");
  const Y = await import("yjs");
  for (const { info, state } of await collab.exportAll()) {
    if (info.kind !== "document") continue;
    const doc = new Y.Doc();
    Y.applyUpdate(doc, state);
    made.push({ id: info.id, name: info.title, extension: "docx", data: await toDocx(yDocToProsemirrorJSON(doc, "content") as never, info.title) });
    doc.destroy();
  }
  const names = mirrorNames(made);
  const inside = folderOf(await handle.getDirectoryHandle("files", { create: true }));
  for (const file of made) await inside.write(names.get(file.id)!, new Blob([file.data]));
}

async function sheetFile(content: unknown) {
  const bytes = (content as { bytes?: unknown } | null)?.bytes;
  if (!(bytes instanceof Uint8Array)) return null;
  const { default: init, Model } = await import("@ironcalc/wasm");
  await init();
  return { extension: "xlsx", data: new Uint8Array(Model.fromBytes(bytes, "en").toXlsx()) as BlobPart };
}

let running: Promise<void> | null = null;
let again = false;

/** Writes a backup if anything has changed since the last one. */
export function backUpNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    const saved = await read();
    if (!saved) return;
    try {
      if ((await access(saved.handle, "queryPermission")) !== "granted") return show(saved, "paused");
      const [{ currentBackup, packBackup, writeBackup }, { rotate }] = await Promise.all([import("./backup"), import("@/bridge/backup")]);
      const { files, documents, ...rest } = await currentBackup();
      const text = writeBackup({ ...rest, files }, new Date(0)) + (documents ?? []).map((d) => `${d.info.title}${d.state.join()}`).join();
      const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].join(".");
      if (digest !== saved.digest) {
        const now = new Date();
        await rotate(folderOf(saved.handle), await packBackup({ files, documents, ...rest }, saved.lock, now), now);
        if (saved.mirror) await mirror(saved.handle);
        Object.assign(saved, { digest, at: now.getTime() });
        await put(saved);
      }
      show(saved, "on");
    } catch {
      show(saved, "failed");
    }
  })().finally(() => {
    running = null;
    if (again) {
      again = false;
      void backUpNow();
    }
  });
  return running;
}

/** Asks for a folder. Called from a click, which the browser requires. */
export async function chooseFolder({ mirror: also = false, passphrase = "" } = {}) {
  const handle = await (window as unknown as { showDirectoryPicker(options: { mode: "readwrite" }): Promise<Handle> }).showDirectoryPicker({ mode: "readwrite" });
  const lock = passphrase ? await (await import("@/bridge/backup")).lockFor(passphrase) : undefined;
  await put({ handle, mirror: also, lock, at: 0, digest: "" });
  localStorage.setItem(FLAG, "on");
  await backUpNow();
  watch();
}

export async function resumeFolder() {
  const saved = await read();
  if (saved && (await access(saved.handle, "requestPermission")) === "granted") await backUpNow();
}

export async function stopFolder() {
  localStorage.removeItem(FLAG);
  await database("readwrite", (store) => store.delete("saved"));
  folderState.set(OFF);
}

let watching = false;
let timer: ReturnType<typeof setTimeout> | undefined;
/** Backs up a little after changes, when the page is left, and every few minutes for what nothing announces. */
export function watch() {
  if (watching) return;
  watching = true;
  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void backUpNow(), WAIT);
  };
  void import("@/visual/workspace/files").then(({ changes }) => changes.subscribe(soon));
  window.addEventListener("storage", soon);
  document.addEventListener("visibilitychange", () => document.hidden && localStorage.getItem(FLAG) && void backUpNow());
  setInterval(() => localStorage.getItem(FLAG) && void backUpNow(), 5 * 60_000);
  soon();
  void read().then(async (saved) => saved && show(saved, (await access(saved.handle, "queryPermission")) === "granted" ? "on" : "paused"));
}
