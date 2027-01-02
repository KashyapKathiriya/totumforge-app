import { ChangedElsewhere, type Backend, type FileMeta, type Guard, type Rescue, type Version, type Write } from "./contract";
import type { Exported } from "./exported";
import { isKind, KINDS } from "./kinds";

/** A version is kept when the last one is at least this old, so a burst of typing makes one. */
export const VERSION_EVERY = 10 * 60_000;
export const MOST_VERSIONS = 20;
export const MOST_NAME = 100;
const MOST_FOLDER = 60;

export interface NewFile {
  id?: string;
  name?: string;
  folder?: string;
  content?: unknown;
  created?: number;
  updated?: number;
  starred?: boolean;
  trashed?: number;
  revision?: string;
}

const text = (value: unknown, most: number) => (typeof value === "string" ? value.trim().slice(0, most) : "");

export function sizeOf(value: unknown): number {
  if (value === undefined || value === null) return 0;
  if (ArrayBuffer.isView(value)) return value.byteLength;
  if (typeof value === "string") return value.length;
  if (typeof value !== "object") return 8;
  return Object.values(value).reduce<number>((sum, item) => sum + sizeOf(item) + 4, 0);
}

/** Whether two pieces of content are the same. */
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (a instanceof Uint8Array) return b instanceof Uint8Array && a.length === b.length && a.every((byte, i) => byte === b[i]);
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => same((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
}

/** Every piece of text in a file, for search. */
function words(value: unknown, into: string[]): string[] {
  if (typeof value === "string") into.push(value);
  else if (value && typeof value === "object" && !ArrayBuffer.isView(value)) for (const item of Object.values(value)) words(item, into);
  return into;
}

/* Bytes have no place in JSON, so a backup writes them as base64 under this key. */
const BYTES = "$bytes";
export function toPlain(value: unknown): unknown {
  if (value instanceof Uint8Array) {
    let binary = "";
    for (let i = 0; i < value.length; i += 0x8000) binary += String.fromCharCode(...value.subarray(i, i + 0x8000));
    return { [BYTES]: btoa(binary) };
  }
  if (Array.isArray(value)) return value.map(toPlain);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, toPlain(item)]));
  return value;
}
export function fromPlain(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(fromPlain);
  if (value && typeof value === "object") {
    const encoded = (value as Record<string, unknown>)[BYTES];
    if (typeof encoded === "string") return Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fromPlain(item)]));
  }
  return value;
}

const newRevision = () => crypto.randomUUID();
const GONE = "This file is no longer on this device.";
const RESCUE = "rescue:";
const versionKey = (id: string, at: number) => `${id}:${String(at).padStart(15, "0")}`;

export function createWorkspace(backend: Backend, { now = Date.now, newId = () => crypto.randomUUID() } = {}) {
  // Changes go one at a time, so two of them never start from the same copy.
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(act: () => Promise<T>): Promise<T> => {
    const next = queue.then(act, act);
    queue = next.catch(() => undefined);
    return next;
  };

  const all = async () => (await backend.all("files")) as FileMeta[];
  const get = async (id: string) => (await backend.get("files", id)) as FileMeta | undefined;
  const read = (id: string) => backend.get("content", id);
  const need = async (id: string) => {
    const meta = await get(id);
    if (!meta) throw new Error(GONE);
    return meta;
  };

  /*
   * Another tab may write between what is read here and what is written from it. So a write says what it has read,
   * and when that is no longer there, nothing lands and the work is done again from what is there now.
   */
  const unchanged = (table: Guard["table"], key: string, value: unknown): Guard => ({ table, key, holds: (now) => same(now, value) });
  const asRead = (id: string, meta: FileMeta | undefined) => unchanged("files", id, meta);
  /** False when something read for it has changed, and then nothing is written. */
  const commit = (writes: Write[], guards: Guard[]) =>
    backend.write(writes, guards).then(
      () => true,
      (problem: unknown) => {
        if (problem instanceof ChangedElsewhere) return false;
        throw problem;
      },
    );
  /** Runs `attempt` in its turn, and again for as long as it gives null. Each time, another tab got its own write in. */
  const untilDone = <T>(attempt: () => Promise<T | null>) =>
    inTurn(async () => {
      for (;;) {
        const result = await attempt();
        if (result !== null) return result;
      }
    });

  const folders = async () => ((await backend.get("meta", "folders")) as string[] | undefined) ?? [];
  const saveFolders = (list: string[]): Write => ({ table: "meta", key: "folders", value: [...new Set(list)].sort((a, b) => a.localeCompare(b)) });
  /** The list of folders after `change`, with the check that it is still the list that was read. */
  const folderWrite = async (change: (list: string[]) => string[]) => {
    const list = (await backend.get("meta", "folders")) as string[] | undefined;
    return { write: saveFolders(change(list ?? [])), guard: unchanged("meta", "folders", list) };
  };
  const addFolder = (folder: string) =>
    untilDone(async () => {
      const name = text(folder, MOST_FOLDER);
      if (!name) return name;
      const { write, guard } = await folderWrite((list) => [...list, name]);
      return (await commit([write], [guard])) ? name : null;
    });

  const versions = async (id: string): Promise<Version[]> => {
    const keys = (await backend.keys("versions", `${id}:`)).sort().reverse();
    return Promise.all(
      keys.map(async (key) => {
        const at = Number(key.slice(id.length + 1));
        return { fileId: id, at, size: sizeOf(await backend.get("versions", key)) };
      }),
    );
  };
  /** The writes that keep `content` as a version and drop the oldest ones beyond the limit. */
  const keepVersion = async (id: string, content: unknown, at: number): Promise<Write[]> => {
    const keys = (await backend.keys("versions", `${id}:`)).sort();
    const extra = keys.slice(0, Math.max(0, keys.length + 1 - MOST_VERSIONS));
    return [{ table: "versions", key: versionKey(id, at), value: content }, ...extra.map((key): Write => ({ table: "versions", key }))];
  };

  const make = (kind: string, given: NewFile): { meta: FileMeta; writes: Write[] } => {
    if (!isKind(kind)) throw new Error("This kind of file is not known.");
    const at = now();
    const meta: FileMeta = {
      id: given.id ?? newId(),
      kind,
      name: text(given.name, MOST_NAME) || `Untitled ${KINDS[kind]!.label.replace(/\S+/g, (word) => (/[A-Z].*[A-Z]/.test(word) ? word : word.toLowerCase()))}`,
      folder: text(given.folder, MOST_FOLDER),
      created: given.created ?? at,
      updated: given.updated ?? at,
      size: sizeOf(given.content),
      revision: given.revision ?? newRevision(),
      starred: given.starred === true,
      ...(given.trashed ? { trashed: given.trashed } : {}),
    };
    return {
      meta,
      writes: [
        { table: "files", key: meta.id, value: meta },
        { table: "content", key: meta.id, value: given.content },
      ],
    };
  };

  const change = (id: string, patch: (meta: FileMeta) => FileMeta) =>
    untilDone(async () => {
      const meta = await need(id);
      const next = patch(meta);
      return (await commit([{ table: "files", key: id, value: next }], [asRead(id, meta)])) ? next : null;
    });
  /** The name a save gives. One that was not changed since it was read does not undo a newer one. */
  const nameFor = (meta: FileMeta, { name, was }: { name?: string; was?: string }) => (name === was ? meta.name : text(name, MOST_NAME) || meta.name);
  const drop = (snapshots: string[] = []) => snapshots.map((snapshot): Write => ({ table: "meta", key: RESCUE + snapshot }));

  const removals = async (id: string): Promise<Write[]> => [
    { table: "files", key: id },
    { table: "content", key: id },
    ...(await backend.keys("versions", `${id}:`)).map((key): Write => ({ table: "versions", key })),
  ];

  return {
    get,
    read,
    folders,
    versions,

    /** Newest first. `trashed` lists the trash instead of the files. */
    async list({ trashed = false, kind }: { trashed?: boolean; kind?: string } = {}) {
      return (await all()).filter((f) => Boolean(f.trashed) === trashed && (!kind || f.kind === kind)).sort((a, b) => b.updated - a.updated);
    },

    /** Makes a file. Throws {@link ChangedElsewhere} when there is one with the id given. `rescued` is as in `write`. */
    create: (kind: string, given: NewFile = {}, { rescued }: { rescued?: string[] } = {}) =>
      inTurn(async () => {
        const { meta, writes } = make(kind, given);
        await backend.write([...writes, ...drop(rescued)], [asRead(meta.id, undefined)]);
        return meta;
      }),

    /**
     * Saves new content, and sometimes keeps the old as a version. With `over`, the revisions that the content was
     * made from, it throws {@link ChangedElsewhere} instead of replacing anything else. `was` is the name that the
     * file had when `name` was read. With `kind`, a file of another kind under this id counts as something else too.
     * `rescued` names the snapshots given to `rescue` that this content makes needless.
     */
    write: (id: string, content: unknown, options: { kind?: string; name?: string; was?: string; over?: string | (string | undefined)[]; revision?: string; rescued?: string[] } = {}) =>
      untilDone(async () => {
        const meta = await get(id);
        if ("over" in options && !(meta && [options.over].flat().includes(meta.revision))) throw new ChangedElsewhere();
        if (!meta) throw new Error(GONE);
        if (options.kind && meta.kind !== options.kind) throw new ChangedElsewhere();
        const at = now();
        const latest = (await backend.keys("versions", `${id}:`)).sort().at(-1);
        const before = await read(id);
        const due = before !== undefined && (!latest || at - Number(latest.slice(id.length + 1)) >= VERSION_EVERY);
        const next: FileMeta = { ...meta, name: nameFor(meta, options), updated: at, size: sizeOf(content), revision: options.revision ?? newRevision() };
        const writes: Write[] = [
          ...(due ? await keepVersion(id, before, at) : []),
          { table: "files", key: id, value: next },
          { table: "content", key: id, value: content },
          ...drop(options.rescued),
        ];
        return (await commit(writes, [asRead(id, meta)])) ? next : null;
      }),

    /** Keeps content in a single step, out of turn, for {@link recover} to put in its file at the next visit. */
    rescue: (rescue: Rescue) => backend.write([...drop(rescue.replaces), { table: "meta", key: RESCUE + rescue.snapshot, value: rescue }]),
    /** Removes snapshots whose content is saved. */
    discard: (snapshots: string[]) => backend.write(drop(snapshots)),
    /**
     * Puts rescued content in its file. If that has changed in another way since, both are kept: `copies` names the
     * files made. One that cannot be put back stays for the next visit, and does not hold up the others.
     */
    async recover() {
      const copies: string[] = [];
      let failed = 0;
      const found = await Promise.all((await backend.keys("meta", RESCUE)).map(async (key) => ({ key, rescue: (await backend.get("meta", key)) as Rescue | undefined })));
      found.sort((a, b) => (a.rescue?.at ?? 0) - (b.rescue?.at ?? 0));
      for (const { key, rescue } of found) {
        // Another tab put it back in the meantime.
        if (!rescue) continue;
        try {
          await untilDone(async () => {
            if (!(await backend.get("meta", key))) return true;
            const { id, kind, content, over, snapshot: revision } = rescue;
            const meta = await get(id);
            const before = await read(id);
            const here = meta?.kind === kind && over.includes(meta.revision);
            const name = meta && here ? nameFor(meta, rescue) : meta?.name;
            // Each is put back once, by the tab that also removes it.
            const guards: Guard[] = [{ table: "meta", key, holds: (value) => value !== undefined }, asRead(id, meta)];
            const done: Write = { table: "meta", key };
            if (meta?.kind === kind && same(before, content) && name === meta.name) return (await commit([done], guards)) || null;
            if (meta && here) {
              const at = now();
              const next: FileMeta = { ...meta, name: name!, updated: at, size: sizeOf(content), revision };
              return (await commit([...(await keepVersion(id, before, at)), { table: "files", key: id, value: next }, { table: "content", key: id, value: content }, done], guards)) || null;
            }
            const made = make(kind, meta ? { name: `Copy of ${rescue.name ?? meta.name}`, folder: meta.folder, content, revision } : { id, name: rescue.name, content, revision });
            if (!(await commit([...made.writes, done], guards))) return null;
            if (meta) copies.push(made.meta.name);
            return true;
          });
        } catch {
          failed++;
        }
      }
      return { copies, failed };
    },

    rename: (id: string, name: string) => change(id, (meta) => ({ ...meta, name: text(name, MOST_NAME) || meta.name, updated: now() })),
    star: (id: string, starred: boolean) => change(id, (meta) => ({ ...meta, starred })),
    trash: (id: string) => change(id, (meta) => ({ ...meta, trashed: now() })),
    restore: (id: string) => change(id, (meta) => Object.fromEntries(Object.entries(meta).filter(([key]) => key !== "trashed")) as unknown as FileMeta),
    async move(id: string, folder: string) {
      const name = text(folder, MOST_FOLDER);
      if (name) await addFolder(name);
      return change(id, (meta) => ({ ...meta, folder: name }));
    },

    duplicate: (id: string) =>
      inTurn(async () => {
        const from = await need(id);
        const { meta, writes } = make(from.kind, { name: `Copy of ${from.name}`, folder: from.folder, content: await read(id) });
        await backend.write(writes);
        return meta;
      }),

    /** Deletes for good, with its versions. */
    remove: (id: string) => inTurn(async () => backend.write(await removals(id))),
    emptyTrash: () =>
      untilDone(async () => {
        const gone = (await all()).filter((f) => f.trashed);
        const writes = (await Promise.all(gone.map((f) => removals(f.id)))).flat();
        return (await commit(writes, gone.map((f) => asRead(f.id, f)))) || null;
      }),

    addFolder,
    /** Removes the folder. Its files stay, in no folder. */
    removeFolder: (folder: string) =>
      untilDone(async () => {
        const moved = (await all()).filter((f) => f.folder === folder);
        const { write, guard } = await folderWrite((list) => list.filter((f) => f !== folder));
        const writes = [write, ...moved.map((f): Write => ({ table: "files", key: f.id, value: { ...f, folder: "" } }))];
        return (await commit(writes, [guard, ...moved.map((f) => asRead(f.id, f))])) || null;
      }),

    /** Puts an earlier version back. What was there is kept as a version too. */
    restoreVersion: (id: string, at: number) =>
      untilDone(async () => {
        const meta = await need(id);
        const old = await backend.get("versions", versionKey(id, at));
        if (old === undefined) throw new Error("That version is no longer kept.");
        const stamp = now();
        const writes: Write[] = [
          ...(await keepVersion(id, await read(id), stamp)),
          { table: "files", key: id, value: { ...meta, updated: stamp, size: sizeOf(old), revision: newRevision() } },
          { table: "content", key: id, value: old },
        ];
        return (await commit(writes, [asRead(id, meta)])) ? { content: old } : null;
      }),

    /** Files whose name or text holds every word of the query. */
    async search(query: string) {
      const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
      const files = (await all()).filter((f) => !f.trashed).sort((a, b) => b.updated - a.updated);
      if (!terms.length) return files;
      const found = await Promise.all(
        files.map(async (file) => {
          const haystack = [file.name, ...words(await read(file.id), [])].join("\n").toLowerCase();
          return terms.every((term) => haystack.includes(term)) ? file : null;
        }),
      );
      return found.filter((f) => f !== null);
    },

    /** True the first time it is asked about a key, and false ever after. Used to bring old saves in once. */
    once: (key: string, act: () => Promise<boolean>) =>
      inTurn(async () => {
        if (await backend.get("meta", `once:${key}`)) return false;
        if (!(await act())) return false;
        await backend.write([{ table: "meta", key: `once:${key}`, value: true }]);
        return true;
      }),
    /** For use inside `once`, which already holds the queue. */
    async adopt(kind: string, given: NewFile) {
      const { meta, writes } = make(kind, given);
      await commit(writes, [asRead(meta.id, undefined)]);
    },

    async exportAll(): Promise<Exported> {
      const files = await all();
      return { folders: await folders(), files: await Promise.all(files.map(async (meta) => ({ ...meta, content: toPlain(await read(meta.id)) }))) };
    },
    /** Adds what a backup holds. A file with the same id is replaced; others are left alone. */
    importAll: (data: Exported) =>
      untilDone(async () => {
        const writes = data.files.flatMap(({ content, kind, ...meta }) => make(kind, { ...meta, revision: undefined, content: fromPlain(content) }).writes);
        const { write, guard } = await folderWrite((list) => [...list, ...data.folders]);
        return (await commit([...writes, write], [guard])) ? data.files.length : null;
      }),
  };
}

export type Workspace = ReturnType<typeof createWorkspace>;
