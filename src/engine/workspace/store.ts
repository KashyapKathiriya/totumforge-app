import { ChangedElsewhere, type Backend, type FileMeta, type Rescue, type Version, type Write } from "./contract";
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
    if (!meta) throw new Error("This file is no longer on this device.");
    return meta;
  };

  const folders = async () => ((await backend.get("meta", "folders")) as string[] | undefined) ?? [];
  const saveFolders = (list: string[]): Write => ({ table: "meta", key: "folders", value: [...new Set(list)].sort((a, b) => a.localeCompare(b)) });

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
    inTurn(async () => {
      const next = patch(await need(id));
      await backend.write([{ table: "files", key: id, value: next }]);
      return next;
    });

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

    create: (kind: string, given: NewFile = {}) =>
      inTurn(async () => {
        const { meta, writes } = make(kind, given);
        await backend.write(writes);
        return meta;
      }),

    /**
     * Saves new content, and sometimes keeps the old as a version. With `over`, the revision that the content was
     * made from, it throws {@link ChangedElsewhere} instead of replacing anything newer. `rescued` says that the
     * same content was also given to `rescue`, which is then not needed any more.
     */
    write: (id: string, content: unknown, options: { name?: string; over?: string; revision?: string; rescued?: boolean } = {}) =>
      inTurn(async () => {
        const checked = "over" in options;
        const current = (value: unknown) => value !== undefined && (value as FileMeta).revision === options.over;
        if (checked && !current(await get(id))) throw new ChangedElsewhere();
        const meta = await need(id);
        const at = now();
        const latest = (await backend.keys("versions", `${id}:`)).sort().at(-1);
        const before = await read(id);
        const due = before !== undefined && (!latest || at - Number(latest.slice(id.length + 1)) >= VERSION_EVERY);
        const next: FileMeta = { ...meta, name: text(options.name, MOST_NAME) || meta.name, updated: at, size: sizeOf(content), revision: options.revision ?? newRevision() };
        const writes: Write[] = [
          ...(due ? await keepVersion(id, before, at) : []),
          { table: "files", key: id, value: next },
          { table: "content", key: id, value: content },
          ...(options.rescued ? [{ table: "meta", key: RESCUE + id } as const] : []),
        ];
        await backend.write(writes, checked ? { table: "files", key: id, holds: current } : undefined);
        return next;
      }),

    /** Keeps content in a single step, out of turn, for {@link recover} to put in its file at the next visit. */
    rescue: (rescue: Rescue) => backend.write([{ table: "meta", key: RESCUE + rescue.id, value: rescue }]),
    /** Puts rescued content in its file. If that has changed in another way since, both are kept. */
    recover: () =>
      inTurn(async () => {
        for (const key of await backend.keys("meta", RESCUE)) {
          const { id, kind, name, content, over } = (await backend.get("meta", key)) as Rescue;
          const done: Write = { table: "meta", key };
          const meta = await get(id);
          const before = await read(id);
          if (meta && same(before, content)) await backend.write([done]);
          else if (meta && over.includes(meta.revision)) {
            const at = now();
            const next: FileMeta = { ...meta, name: text(name, MOST_NAME) || meta.name, updated: at, size: sizeOf(content), revision: newRevision() };
            const writes: Write[] = [...(await keepVersion(id, before, at)), { table: "files", key: id, value: next }, { table: "content", key: id, value: content }, done];
            const holds = (value: unknown) => (value as FileMeta | undefined)?.revision === meta.revision;
            // If another tab is quicker, this waits for the next visit, which finds the change.
            await backend.write(writes, { table: "files", key: id, holds }).catch((problem: unknown) => {
              if (!(problem instanceof ChangedElsewhere)) throw problem;
            });
          } else {
            const given = meta ? { name: `Copy of ${name ?? meta.name}`, folder: meta.folder } : { id, name };
            await backend.write([...make(kind, { ...given, content }).writes, done]);
          }
        }
      }),

    rename: (id: string, name: string) => change(id, (meta) => ({ ...meta, name: text(name, MOST_NAME) || meta.name, updated: now() })),
    star: (id: string, starred: boolean) => change(id, (meta) => ({ ...meta, starred })),
    trash: (id: string) => change(id, (meta) => ({ ...meta, trashed: now() })),
    restore: (id: string) => change(id, (meta) => Object.fromEntries(Object.entries(meta).filter(([key]) => key !== "trashed")) as unknown as FileMeta),
    async move(id: string, folder: string) {
      const name = text(folder, MOST_FOLDER);
      if (name) await inTurn(async () => backend.write([saveFolders([...(await folders()), name])]));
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
      inTurn(async () => {
        const gone = (await all()).filter((f) => f.trashed);
        await backend.write((await Promise.all(gone.map((f) => removals(f.id)))).flat());
      }),

    addFolder: (folder: string) =>
      inTurn(async () => {
        const name = text(folder, MOST_FOLDER);
        if (name) await backend.write([saveFolders([...(await folders()), name])]);
        return name;
      }),
    /** Removes the folder. Its files stay, in no folder. */
    removeFolder: (folder: string) =>
      inTurn(async () => {
        const moved = (await all()).filter((f) => f.folder === folder);
        await backend.write([
          saveFolders((await folders()).filter((f) => f !== folder)),
          ...moved.map((f): Write => ({ table: "files", key: f.id, value: { ...f, folder: "" } })),
        ]);
      }),

    /** Puts an earlier version back. What was there is kept as a version too. */
    restoreVersion: (id: string, at: number) =>
      inTurn(async () => {
        const meta = await need(id);
        const old = await backend.get("versions", versionKey(id, at));
        if (old === undefined) throw new Error("That version is no longer kept.");
        const stamp = now();
        await backend.write([
          ...(await keepVersion(id, await read(id), stamp)),
          { table: "files", key: id, value: { ...meta, updated: stamp, size: sizeOf(old), revision: newRevision() } },
          { table: "content", key: id, value: old },
        ]);
        return old;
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
      if (!(await get(meta.id))) await backend.write(writes);
    },

    async exportAll(): Promise<Exported> {
      const files = await all();
      return { folders: await folders(), files: await Promise.all(files.map(async (meta) => ({ ...meta, content: toPlain(await read(meta.id)) }))) };
    },
    /** Adds what a backup holds. A file with the same id is replaced; others are left alone. */
    importAll: (data: Exported) =>
      inTurn(async () => {
        const writes = data.files.flatMap(({ content, kind, ...meta }) => make(kind, { ...meta, revision: undefined, content: fromPlain(content) }).writes);
        await backend.write([...writes, saveFolders([...(await folders()), ...data.folders])]);
        return data.files.length;
      }),
  };
}

export type Workspace = ReturnType<typeof createWorkspace>;
