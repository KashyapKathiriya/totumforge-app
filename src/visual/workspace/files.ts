import { workspace } from "@/bridge/workspace";
import { createStore, type Store } from "@/visual/lib/store";
import { toast } from "@/visual/lib/ui";
import { bringOldSaves } from "./migrate";

/** The file a screen is working on. */
export interface Active {
  /** Null until something is saved. */
  id: string | null;
  content: unknown;
  /** Asked for as new, so it starts blank and not with the example. */
  fresh: boolean;
  name?: string;
}

export type SaveState = "saved" | "saving" | "failed";
export const saveState = createStore<SaveState>("saved");
/** Goes up when files are added, renamed or removed, so lists can read again. */
export const changes = createStore(0);

const slots = new Map<string, Store<Active | null>>();
export function slot(kind: string) {
  let found = slots.get(kind);
  if (!found) slots.set(kind, (found = createStore<Active | null>(null)));
  return found;
}

let channel: BroadcastChannel | null = null;
/** Tells this tab and the others that the files changed. */
export function changed(id?: string) {
  changes.set((n) => n + 1);
  channel?.postMessage(id ?? "");
}
function listen() {
  if (channel || typeof BroadcastChannel === "undefined") return;
  channel = new BroadcastChannel("totumforge:workspace");
  channel.onmessage = ({ data }) => {
    changes.set((n) => n + 1);
    for (const [kind, store] of slots) {
      // Another tab saved the file that is open here. Ours is read again, unless it has changes still to save.
      if (store.get()?.id === data && !waiting.has(kind)) void openFile(kind, data as string);
    }
  };
}

const LAST = "totumforge:last:";
const remember = (kind: string, id: string) => {
  try {
    localStorage.setItem(LAST + kind, id);
  } catch {
    // Without storage, the newest file is opened instead.
  }
};

/* ---------- Saving ---------- */

const waiting = new Map<string, { timer: ReturnType<typeof setTimeout>; active: Active }>();
let saving: Promise<void> = Promise.resolve();
let warned = false;

/*
 * A write to the database may not finish if the page is closed just after a change. So the latest change is
 * also noted in localStorage at once, and read back if the database turns out to be behind.
 */
const DRAFT = "totumforge:draft:";
interface Draft {
  id: string | null;
  name?: string;
  content: unknown;
  at: number;
}
function note(kind: string, { id, name, content }: Active) {
  // A workbook is bytes, which do not fit here. Its screen saves once a second.
  if (kind === "sheet") return;
  try {
    localStorage.setItem(DRAFT + kind, JSON.stringify({ id, name, content, at: Date.now() } satisfies Draft));
  } catch {
    // Too large for localStorage. The database write still happens.
  }
}
function draftOf(kind: string): Draft | null {
  try {
    return JSON.parse(localStorage.getItem(DRAFT + kind) ?? "null") as Draft | null;
  } catch {
    return null;
  }
}
function forget(kind: string) {
  try {
    localStorage.removeItem(DRAFT + kind);
  } catch {
    // Nothing was noted.
  }
}

function write(kind: string, active: Active) {
  clearTimeout(waiting.get(kind)?.timer);
  waiting.delete(kind);
  const { content, name } = active;
  saving = saving.then(async () => {
    try {
      if (active.id) await workspace.write(active.id, content, { name });
      else {
        active.id = (await workspace.create(kind, { name, content })).id;
        // Asks the browser not to clear what is saved when it runs short of room.
        void navigator.storage?.persist?.().catch(() => false);
        remember(kind, active.id);
      }
      warned = false;
      // A newer change has its own note, which must stay until it is written too.
      if (!waiting.has(kind)) forget(kind);
      if (!waiting.size) saveState.set("saved");
      changed(active.id);
    } catch {
      saveState.set("failed");
      if (!warned) toast("This browser could not save. Its storage may be full or turned off.");
      warned = true;
    }
  });
}

/** Saves a moment from now, so that typing does not write on every key. */
export function keep(kind: string, active: Active) {
  clearTimeout(waiting.get(kind)?.timer);
  note(kind, active);
  waiting.set(kind, { active, timer: setTimeout(() => write(kind, active), kind === "sheet" ? 0 : 400) });
  saveState.set("saving");
}

/** Writes everything still waiting. */
export function flush() {
  for (const [kind, { active }] of [...waiting]) write(kind, active);
  return saving;
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => void flush());
  document.addEventListener("visibilitychange", () => document.hidden && void flush());
}

/* ---------- Names ---------- */

/** Screens that show the file's name in their own content say how to change it. */
export const onRename = new Map<string, (name: string) => void>();

export function renameFile(kind: string, name: string) {
  const active = slot(kind).get();
  if (!active) return;
  active.name = name;
  const own = onRename.get(kind);
  if (own) own(name);
  else if (active.id) {
    void workspace.rename(active.id, name).then(() => changed(active.id!));
  }
}

/* ---------- Opening ---------- */

/** Opens a file, a new one, or else the one worked on last. */
export async function openFile(kind: string, id?: string): Promise<Active> {
  listen();
  await flush();
  let active: Active = { id: null, content: null, fresh: id === "new" };
  try {
    await bringOldSaves();
    if (id !== "new") {
      const files = await workspace.list({ kind });
      let last: string | null = null;
      try {
        last = localStorage.getItem(LAST + kind);
      } catch {
        // The newest is used.
      }
      const file = id ? await workspace.get(id) : (files.find((f) => f.id === last) ?? files[0]);
      if (id && !file) toast("That file is no longer on this device.");
      else if (file) {
        active = { id: file.id, content: await workspace.read(file.id), fresh: false, name: file.name };
        remember(kind, file.id);
      }
    }
    const draft = id === "new" ? null : draftOf(kind);
    if (draft && draft.id === active.id && (!id || id === draft.id)) {
      const saved = draft.id ? await workspace.get(draft.id) : undefined;
      if (!saved || draft.at > saved.updated) {
        active = { id: active.id, content: draft.content, fresh: false, name: draft.name };
        keep(kind, active);
      }
    }
  } catch {
    saveState.set("failed");
    toast("This browser is not letting the site save anything, so work here is not kept.");
  }
  slot(kind).set(active);
  return active;
}

/** Something read from a file on the device becomes a file of its own, so it never replaces the one that is open. */
export async function openAsNew(kind: string, name: string, content: unknown) {
  await flush();
  const { id } = await workspace.create(kind, { name, content });
  changed(id);
  await openFile(kind, id);
}

/**
 * The content of whichever file is open, as a store a screen can read and change.
 * `clean` turns what was saved into something usable, and gives the example when nothing was.
 */
export function fileStore<T>(kind: string, clean: (value: unknown) => T, blank: () => T): Store<T> {
  const open = slot(kind);
  const listeners = new Set<() => void>();
  let seen: Active | null | undefined;
  let value: T;
  const get = () => {
    const active = open.get();
    if (active !== seen) {
      seen = active;
      value = active?.fresh ? blank() : clean(active?.content ?? null);
      // A new file is saved at once, so that it is in the list even if nothing is typed.
      if (active?.fresh && !active.id) {
        active.content = value;
        keep(kind, active);
      }
    }
    return value;
  };
  return {
    get,
    set(next) {
      const before = get();
      const result = typeof next === "function" ? (next as (current: T) => T)(before) : next;
      if (Object.is(result, before)) return;
      value = result;
      // Before anything has opened, such as on the server, there is nowhere to save.
      const active = open.get();
      if (active) {
        active.content = result;
        keep(kind, active);
      }
      for (const listener of [...listeners]) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      const stop = open.subscribe(listener);
      return () => {
        listeners.delete(listener);
        stop();
      };
    },
  };
}
