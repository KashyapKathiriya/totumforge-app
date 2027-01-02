import { ChangedElsewhere, workspace, type FileMeta } from "@/bridge/workspace";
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
  /** The name that is stored, as far as this tab knows. A save gives the name only when it is another one. */
  known?: string;
  /** The saved content that this was read from or last written as, so that a newer one is never replaced. */
  revision?: string;
}

export type SaveState = "saved" | "saving" | "failed";
/** Goes up when something starts or stops waiting to be saved. Read {@link stateOf} then. */
export const saves = createStore(0);
/** Goes up when files are added, renamed or removed, so lists can read again. */
export const changes = createStore(0);

const slots = new Map<string, Store<Active | null>>();
export function slot(kind: string) {
  let found = slots.get(kind);
  if (!found) slots.set(kind, (found = createStore<Active | null>(null)));
  return found;
}

/**
 * A screen that keeps its content in an engine of its own, such as the spreadsheet, says here how to reach it.
 * Such content is too large for the note in localStorage, so the screen does not move to another file until the
 * open one is saved, and a newer save from another tab is never replaced.
 */
export interface Hold {
  /** Ends the typing in an open cell, as leaving the cell does. */
  commit(): void;
  /** Gives the changes made since the last call to {@link keep}. False when they could not be read. */
  drain(): boolean;
  /** True while something is typed that `drain` does not see yet. */
  busy(): boolean;
  /** True when changes were seen that `drain` could not give. */
  stuck(): boolean;
  /** The file got another name without the screen asking. */
  named(active: Active): void;
}
export const holds = new Map<string, Hold>();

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
      const active = store.get();
      if (active?.id && active.id === data) void refresh(kind, active).catch(() => undefined);
    }
  };
}

/** Another tab saved the file that is open here. It is read again, unless there are changes here still to save. */
async function refresh(kind: string, active: Active) {
  const hold = holds.get(kind);
  const turn = turns.get(kind) ?? 0;
  const file = await workspace.get(active.id!);
  // Another kind of file in its place is not for this screen. The next save here makes a file of its own.
  if (file?.kind !== kind) return;
  const same = hold && file.revision !== undefined && file.revision === active.revision;
  const content = same ? null : await workspace.read(file.id);
  // Only now is it known what is unsaved here, or whether another file was opened meanwhile.
  if (slot(kind).get() !== active || (turns.get(kind) ?? 0) !== turn) return;
  if (hold?.busy() || hold?.drain() === false || unsaved(active)) return;
  if (!same) return slot(kind).set(activeOf(file, content));
  if (file.name === active.name) return;
  active.name = active.known = file.name;
  hold.named(active);
  changes.set((n) => n + 1);
}
const activeOf = (file: FileMeta, content: unknown): Active => ({ id: file.id, content, fresh: false, name: file.name, known: file.name, revision: file.revision });

const LAST = "totumforge:last:";
const remember = (kind: string, id: string) => {
  try {
    localStorage.setItem(LAST + kind, id);
  } catch {
    // Without storage, the newest file is opened instead.
  }
};

/* ---------- Saving ---------- */

/** Changes still to write, by the file they belong to. One that could not be written stays, and is tried again. */
const waiting = new Map<Active, { kind: string; timer?: ReturnType<typeof setTimeout>; failed?: boolean }>();
/** Files being written at this moment. */
const writing = new Map<Active, { kind: string; left: number }>();
/** Kinds whose files could not be read. */
const broken = new Set<string>();
/** The ids of files not created yet. Trying again with the same one cannot make a second file. */
const planned = new WeakMap<Active, string>();
/**
 * The revisions that the content here was made from, oldest first: the one that was read, and each that this tab
 * gave it since. A file with one of these holds our own earlier work, even if we never heard that it landed.
 */
const lines = new WeakMap<Active, (string | undefined)[]>();
const lineOf = (active: Active) => lines.get(active) ?? (active.id ? [active.revision] : []);
function next(active: Active) {
  const revision = crypto.randomUUID();
  const before = lineOf(active);
  lines.set(active, [...before, revision]);
  return { revision, before };
}
/** What {@link rescue} kept and no save has taken over yet, oldest first. */
const rescued = new WeakMap<Active, { snapshot: string; content: unknown }[]>();
let saving: Promise<void> = Promise.resolve();
let warned = false;

const unsaved = (active: Active) => waiting.has(active) || writing.has(active);
const moved = () => saves.set((n) => n + 1);

/** How the open file of this kind is doing. */
export function stateOf(kind: string): SaveState {
  const active = slot(kind).get();
  // A file that was left behind with unsaved changes still counts, so the bar does not say "Saved" over it.
  const failed = [...waiting.values()].some((entry) => entry.kind === kind && entry.failed);
  if (broken.has(kind) || holds.get(kind)?.stuck() || failed) return "failed";
  return active && unsaved(active) ? "saving" : "saved";
}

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

interface Save {
  content: unknown;
  revision: string;
  rescued: string[];
  /** The revisions that it may replace. */
  over: (string | undefined)[];
}

async function create(kind: string, active: Active, { over, rescued, ...given }: Save & { folder?: string; name?: string }) {
  const id = planned.get(active) ?? crypto.randomUUID();
  planned.set(active, id);
  const file = await workspace.create(kind, { ...given, id }, { rescued }).catch((problem: unknown) => {
    if (!(problem instanceof ChangedElsewhere)) throw problem;
    // An earlier attempt landed after all, or another tab put back what this one kept as it closed.
    return workspace.write(id, given.content, { kind, name: given.name, over, revision: given.revision, rescued });
  });
  planned.delete(active);
  active.id = file.id;
  // Asks the browser not to clear what is saved when it runs short of room.
  void navigator.storage?.persist?.().catch(() => false);
  if (slot(kind).get() === active) remember(kind, file.id);
  return file;
}

/** What is here and what is there are both kept: this one becomes a file of its own. */
async function part(kind: string, active: Active, save: Save) {
  const id = active.id ?? planned.get(active)!;
  const there = await workspace.get(id);
  const name = active.name ?? there?.name;
  planned.delete(active);
  const file = await create(kind, active, { ...save, over: [], name: there && name ? `Copy of ${name}` : name, folder: there?.folder });
  active.name = active.known = file.name;
  holds.get(kind)?.named(active);
  if (there && there.kind !== kind) toast(`Another kind of file has taken this one’s place. Your version is now “${file.name}”.`);
  else if (there) toast(`This file was also changed somewhere else. Your version is now “${file.name}”.`, () => void openFile(kind, id), "Open the original");
  else toast("This file was deleted. Your version is kept as a new file.");
  return file;
}

function write(kind: string, active: Active) {
  clearTimeout(waiting.get(active)?.timer);
  waiting.delete(active);
  writing.set(active, { kind, left: (writing.get(active)?.left ?? 0) + 1 });
  // What is written is what was here at this moment, whatever happens to the file before its turn comes.
  const { content } = active;
  const { revision } = next(active);
  /** The snapshots that this save makes needless: those from before it, and one of the same content. */
  const covered = () => {
    const line = lineOf(active);
    return (rescued.get(active) ?? []).filter((kept) => kept.content === content || line.indexOf(kept.snapshot) < line.indexOf(revision)).map((kept) => kept.snapshot);
  };
  saving = saving.then(async () => {
    try {
      const { id, name, known: was } = active;
      const line = lineOf(active);
      const save: Save = { content, revision, rescued: covered(), over: line.slice(0, line.indexOf(revision)) };
      let file: FileMeta;
      try {
        if (!id) file = await create(kind, active, { ...save, name });
        else file = await workspace.write(id, content, { kind, name, was, revision, rescued: save.rescued, ...(holds.has(kind) ? { over: save.over } : {}) });
      } catch (problem) {
        if (!(problem instanceof ChangedElsewhere)) throw problem;
        file = await part(kind, active, save);
      }
      active.revision = file.revision;
      const hold = holds.get(kind);
      if (active.name !== name) active.known = file.name;
      else if (!hold || file.name === name) active.known = name;
      else {
        // A name given in another tab is taken over, where the screen can be told.
        active.name = active.known = file.name;
        hold.named(active);
      }
      // One kept while this was being written may hold no more than what is now saved.
      const late = covered().filter((snapshot) => !save.rescued.includes(snapshot));
      if (late.length) await workspace.discard(late).catch(() => undefined);
      const gone = [...save.rescued, ...late];
      rescued.set(active, (rescued.get(active) ?? []).filter((kept) => !gone.includes(kept.snapshot)));
      lines.set(active, lineOf(active).slice(lineOf(active).indexOf(revision)));
      warned = false;
      broken.delete(kind);
      done(active);
      // A newer change has its own note, which must stay until it is written too.
      if (![...waiting.values()].some((entry) => entry.kind === kind)) forget(kind);
      changed(file.id);
    } catch {
      done(active);
      // A newer change of the same file is tried in its place.
      if (!waiting.has(active)) waiting.set(active, { kind, failed: true });
      if (!warned) toast("This browser could not save. Its storage may be full or turned off.");
      warned = true;
    }
    moved();
  });
}
function done(active: Active) {
  const entry = writing.get(active)!;
  if (!--entry.left) writing.delete(active);
}

/** Saves a moment from now, so that typing does not write on every key. */
export function keep(kind: string, active: Active) {
  clearTimeout(waiting.get(active)?.timer);
  // An older copy of the same file, from before it was opened again, has nothing more to say.
  for (const [other, entry] of waiting)
    if (other !== active && active.id && other.id === active.id) {
      clearTimeout(entry.timer);
      waiting.delete(other);
    }
  note(kind, active);
  waiting.set(active, { kind, timer: setTimeout(() => write(kind, active), holds.has(kind) ? 0 : 400) });
  moved();
}

/** Keeps what a screen holds and has not saved, in one step that a closing page still has time for. */
function rescue() {
  for (const [active, { kind }] of new Map<Active, { kind: string }>([...waiting, ...writing])) {
    const { content, name, known: was } = active;
    const before = rescued.get(active) ?? [];
    if (!holds.has(kind) || !content || before.at(-1)?.content === content) continue;
    const id = active.id ?? planned.get(active) ?? crypto.randomUUID();
    if (!active.id) planned.set(active, id);
    const { revision: snapshot, before: over } = next(active);
    const replaces = before.map((kept) => kept.snapshot);
    rescued.set(active, [...before, { snapshot, content }]);
    const without = (gone: string[]) => rescued.set(active, rescued.get(active)!.filter((kept) => !gone.includes(kept.snapshot)));
    void workspace.rescue({ snapshot, replaces, id, kind, name, was, content, over, at: Date.now() }).then(
      () => without(replaces),
      () => without([snapshot]),
    );
  }
}

/** Writes everything still waiting. False when something could not be saved; it is kept, and tried again next time. */
export async function flush(): Promise<boolean> {
  let sound = true;
  for (const hold of holds.values()) if (!hold.drain()) sound = false;
  for (const [active, { kind }] of [...waiting]) write(kind, active);
  await saving;
  return sound && ![...waiting.values()].some((entry) => entry.failed);
}

/** Saves the open file of this kind, with what changes meanwhile. False when it could not be saved. */
export async function settle(kind: string): Promise<boolean> {
  const hold = holds.get(kind);
  for (;;) {
    const active = slot(kind).get();
    hold?.commit();
    if (hold?.drain() === false) return false;
    if (!active || !unsaved(active)) return true;
    if (waiting.has(active)) write(kind, active);
    await saving;
    if (waiting.get(active)?.failed) return false;
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    for (const hold of holds.values()) {
      hold.commit();
      hold.drain();
    }
    rescue();
    void flush();
  });
  // A write may not finish once the page has gone. What has no note in localStorage is asked about first.
  window.addEventListener("beforeunload", (event) => {
    for (const hold of holds.values()) {
      hold.commit();
      if (!hold.drain()) event.preventDefault();
    }
    if (![...waiting.values(), ...writing.values()].some(({ kind }) => holds.has(kind))) return;
    event.preventDefault();
    // Kept here already, since what is asked for in pagehide is at times too late. A save removes it if the page stays.
    rescue();
    void flush();
  });
  document.addEventListener("visibilitychange", () => document.hidden && void flush());
}

/* ---------- Names ---------- */

/** Screens that show the file's name in their own content say how to change it. False when they have not read it yet. */
export const onRename = new Map<string, (name: string) => void | false>();

export function renameFile(kind: string, name: string) {
  const active = slot(kind).get();
  if (!active) return;
  active.name = name;
  const own = onRename.get(kind);
  if (own && own(name) !== false) return;
  const { id } = active;
  if (id)
    void workspace.rename(id, name).then(
      () => {
        if (active.name === name) active.known = name;
        changed(id);
      },
      () => toast("The new name could not be saved."),
    );
}

/* ---------- Opening ---------- */

const turns = new Map<string, number>();
/** Takes a turn to open a file. Of several, the last one asked for is the one that opens, however long each takes. */
export function begin(kind: string): number {
  const turn = (turns.get(kind) ?? 0) + 1;
  turns.set(kind, turn);
  return turn;
}
const over = (kind: string, turn: number) => turns.get(kind) !== turn;

const called = (active: Active) => (active.name ? `“${active.name}”` : "The open file");
function refuse(active: Active, leave?: () => void) {
  toast(`${called(active)} could not be saved, so it stays open. Save a copy to your device, or make room and try again.`, leave, "Leave anyway");
}

/**
 * Opens a file, a new one, or else the one worked on last. Gives the file that is open afterwards: the one before,
 * if that could not be saved or the new one could not be read. Null when something else was asked for meanwhile.
 * With `leave`, a file that could not be saved is left. It stays in memory and is tried again.
 */
export async function openFile(kind: string, id?: string, { leave = false }: { leave?: boolean } = {}): Promise<Active | null> {
  const turn = begin(kind);
  const open = slot(kind);
  const held = holds.has(kind) && !leave;
  const stay = (active: Active) => {
    refuse(active, () => void openFile(kind, id, { leave: true }));
    return active;
  };
  const stayOpen = () => {
    const current = open.get();
    return current ? stay(current) : null;
  };
  listen();
  holds.get(kind)?.commit();
  if (held && !(await settle(kind))) return over(kind, turn) ? null : stayOpen();
  await flush();
  let active: Active = { id: null, content: null, fresh: id === "new" };
  let sound = true;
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
      else if (file && file.kind !== kind) {
        // An address with the wrong editor in it. What is written here must not end up in that file.
        if (over(kind, turn)) return null;
        const there = `/edit/${file.kind}#f=${file.id}`;
        toast(`“${file.name}” belongs to another app, so it was not opened here.`, () => location.assign(there), "Open it there");
        const before = open.get();
        if (before) return before;
      }
      else if (file) active = activeOf(file, await workspace.read(file.id));
    }
    const left = [...waiting.keys()].find((other) => active.id && other.id === active.id);
    const draft = id === "new" || left ? null : draftOf(kind);
    if (left) active = left;
    else if (draft && draft.id === active.id && (!id || id === draft.id)) {
      const saved = draft.id ? await workspace.get(draft.id) : undefined;
      if (!saved || draft.at > saved.updated) {
        active = { ...active, content: draft.content, fresh: false, name: draft.name };
        keep(kind, active);
      }
    }
  } catch {
    if (over(kind, turn)) return null;
    const before = open.get();
    if (before) {
      toast("That file could not be read, so it was not opened. Nothing in it was changed.");
      return before;
    }
    sound = false;
    broken.add(kind);
    moved();
    toast("This browser is not letting the site save anything, so work here is not kept.");
  }
  // Something may have been typed while the next file was read.
  if (held && !(await settle(kind))) return over(kind, turn) ? null : stayOpen();
  if (over(kind, turn)) return null;
  if (active.id) remember(kind, active.id);
  if (sound) broken.delete(kind);
  open.set(active);
  return active;
}

/**
 * Something read from a file on the device becomes a file of its own, so it never replaces the one that is open.
 * True when it is open afterwards. Take the turn with {@link begin} before reading something that takes long.
 */
export async function openAsNew(kind: string, name: string, content: unknown, turn = begin(kind)): Promise<boolean> {
  const open = slot(kind);
  const held = holds.has(kind);
  listen();
  if (held && !over(kind, turn) && !(await settle(kind))) {
    refuse(open.get()!);
    return false;
  }
  await flush();
  const file = await workspace.create(kind, { name, content });
  changed(file.id);
  if (over(kind, turn) || (held && !(await settle(kind))) || over(kind, turn)) {
    toast(`“${file.name}” is in your files.`);
    return false;
  }
  remember(kind, file.id);
  open.set(activeOf(file, content));
  return true;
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
