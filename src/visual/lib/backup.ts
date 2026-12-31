import type { Lock } from "@/bridge/backup";
import type { SavedDocument } from "@/bridge/collab";
import { KINDS, readExported, type Exported } from "@/bridge/workspace-kinds";
import { areCustomTools } from "./customTools";
import { cleanHistory, history, type History } from "./history";
import { cleanLibrary, currentLibrary, librarySaved, updateLibrary, type Library } from "./library";
import { cleanPipelines, pipelines, type Pipeline } from "./pipelines";
import { cleanPrefs, prefs, savePrefs, type Prefs } from "./prefs";
import { cleanWorkspaces, workspaces, type Workspace } from "./workspaces";

/**
 * Everything the app saves, as one .totum file, sealed with a passphrase if wanted. Secret options are
 * dropped by each section's cleaner. Agreements to download an engine are left out, because they are given
 * per browser. The JSON exports of earlier versions still open.
 */
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 100 * 1024 * 1024;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const listOf = (value: unknown, ok: (item: unknown) => boolean) => Array.isArray(value) && value.every(ok);
const has = (value: unknown, texts: string[], numbers: string[] = []) =>
  isObject(value) && texts.every((key) => isText(value[key])) && numbers.every((key) => Number.isFinite(value[key]));

/**
 * What screens keep for themselves, by the localStorage key each one uses, with a check of its shape.
 * A test fails when a screen saves under a key that is missing here.
 */
export const SCREEN_DATA: Record<string, { name: string; valid: (value: unknown) => boolean }> = {
  // Code that arrives this way is only stored. It runs when the user presses Run on the custom tools page.
  "totumforge.custom-tools": { name: "custom tools", valid: areCustomTools },
  "totumforge.notes": {
    name: "notes",
    valid: (value) => isObject(value) && listOf(value.list, (note) => has(note, ["id", "title", "text"])),
  },
  "totumforge.timers": {
    name: "timers",
    valid: (value) => listOf(value, (timer) => has(timer, ["id", "kind", "name"], ["duration", "elapsed"])),
  },
  "totumforge.habits": { name: "habits", valid: (value) => isObject(value) && listOf(value.list, (habit) => has(habit, ["id", "name"])) },
  "totumforge.reading": { name: "reading places and highlights", valid: (value) => isObject(value) && isObject(value.books) },
  "totumforge.focus": { name: "focus timer", valid: isObject },
  "totumforge.cities": { name: "world clock cities", valid: (value) => listOf(value, (city) => has(city, ["name", "zone"])) },
  "totumforge.table": {
    name: "table editor",
    valid: (value) => isObject(value) && listOf(value.rows, (row) => listOf(row, isText)) && listOf(value.align, isText),
  },
  "totumforge.markdown": { name: "Markdown draft", valid: isText },
  "totumforge.playground": { name: "code playground draft", valid: isObject },
  "totumforge.mermaid": { name: "diagram draft", valid: isObject },
  "totumforge.flowchart": { name: "flowchart", valid: (value) => isObject(value) && Array.isArray(value.steps) && Array.isArray(value.arrows) },
  "totumforge.gantt": { name: "Gantt chart", valid: (value) => isObject(value) && Array.isArray(value.tasks) },
  "totumforge.roadmap": { name: "roadmap", valid: (value) => isObject(value) && Array.isArray(value.tasks) },
  "totumforge.kanban": { name: "kanban board", valid: (value) => isObject(value) && Array.isArray(value.columns) },
  "totumforge.orgchart": { name: "org chart", valid: (value) => isObject(value) && Array.isArray(value.people) },
  "totumforge.swot": { name: "SWOT analysis", valid: (value) => isObject(value) && Array.isArray(value.columns) },
  "totumforge.eisenhower": { name: "Eisenhower matrix", valid: (value) => isObject(value) && Array.isArray(value.columns) },
  "totumforge.retro": { name: "retrospective", valid: (value) => isObject(value) && Array.isArray(value.columns) },
  "totumforge.mindmap": { name: "mind map", valid: (value) => isObject(value) && isText(value.text) && Array.isArray(value.children) },
  "totumforge.latex": { name: "equation draft", valid: isObject },
  "totumforge.meta-tags": { name: "meta tag draft", valid: isObject },
  "totumforge.robots-sitemap": { name: "robots and sitemap draft", valid: isObject },
  "totumforge.signature": { name: "email signature", valid: isObject },
  "totumforge.typing": { name: "typing best", valid: isObject },
  "totumforge.flashcards": { name: "flashcard decks", valid: (value) => isObject(value) && listOf(value.list, isObject) },
  "totumforge.whiteboard": { name: "whiteboard", valid: (value) => listOf(value, isObject) },
};

/** Sections that are missing from a file are left as they are. */
export interface Backup {
  prefs?: Prefs;
  library?: Library;
  workspaces?: Workspace[];
  pipelines?: Pipeline[];
  history?: History;
  data?: Record<string, unknown>;
  /** The workspace: every sheet, diagram, plan and other file. */
  files?: Exported;
  /** Documents and team boards. Only .totum backups hold them. */
  documents?: SavedDocument[];
}

export function screenData(storage: Pick<Storage, "getItem">): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(SCREEN_DATA).flatMap(([key, { valid }]) => {
      try {
        const value: unknown = JSON.parse(storage.getItem(key) ?? "null");
        return value !== null && valid(value) ? [[key, value]] : [];
      } catch {
        return [];
      }
    }),
  );
}

export function writeBackup(backup: Backup, at = new Date()): string {
  const { prefs, library, workspaces, pipelines, history, data, files } = backup;
  return JSON.stringify(
    {
      app: "totumforge",
      version: BACKUP_VERSION,
      exportedAt: at.toISOString(),
      prefs,
      // Cleaning again here means that no secret leaves, however it got in.
      library: library && cleanLibrary(library),
      workspaces,
      pipelines: pipelines && cleanPipelines(pipelines),
      history: history && cleanHistory(history),
      data,
      files,
    },
    null,
    2,
  );
}

const SECTIONS = {
  prefs: { shape: isObject, clean: cleanPrefs },
  library: { shape: isObject, clean: cleanLibrary },
  workspaces: { shape: Array.isArray, clean: cleanWorkspaces },
  pipelines: { shape: Array.isArray, clean: cleanPipelines },
  history: { shape: isObject, clean: cleanHistory },
};

/** Checks a whole file before anything is changed. Throws an Error whose message says what is wrong. */
export function readBackup(text: string, most = MAX_BACKUP_BYTES): Backup {
  if (text.length > most) throw new Error("This file is too large to be a TotumForge export.");
  let given: unknown;
  try {
    given = JSON.parse(text);
  } catch {
    throw new Error("This is not JSON. Choose a file made by “Export everything”.");
  }
  if (!isObject(given) || given.app !== "totumforge") throw new Error("These are not TotumForge settings.");
  if (given.version !== BACKUP_VERSION) throw new Error("This was made by another version of TotumForge, which this one cannot read.");

  const backup: Record<string, unknown> = {};
  for (const [key, { shape, clean }] of Object.entries(SECTIONS)) {
    if (given[key] === undefined) continue;
    if (!shape(given[key])) throw new Error(`The “${key}” part of this file is damaged.`);
    backup[key] = clean(given[key]);
  }
  if (given.data !== undefined) {
    if (!isObject(given.data)) throw new Error("The “data” part of this file is damaged.");
    const data: Record<string, unknown> = {};
    // Keys that this version does not know are never written.
    for (const [key, { name, valid }] of Object.entries(SCREEN_DATA)) {
      if (!Object.hasOwn(given.data, key)) continue;
      if (!valid(given.data[key])) throw new Error(`The ${name} in this file are damaged.`);
      data[key] = given.data[key];
    }
    backup.data = data;
  }
  if (given.files !== undefined) {
    const files = readExported(given.files);
    if (!files) throw new Error("The “files” part of this file is damaged.");
    backup.files = files;
  }
  if (!Object.keys(backup).length) throw new Error("There is nothing in this file to load.");
  return backup as Backup;
}

/** What a file holds, in a few words, for the question before it replaces anything. */
export function describeBackup({ prefs, library, workspaces, pipelines, history, data, files, documents }: Backup): string[] {
  const count = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
  return [
    ...(prefs ? ["Look and home page layout"] : []),
    ...(library ? [`Bench, shortcuts and ${count(Object.values(library.presets).flat().length, "preset")}`] : []),
    ...(workspaces ? [count(workspaces.length, "workspace")] : []),
    ...(pipelines ? [count(pipelines.length, "pipeline")] : []),
    ...(history ? [`History with ${history.entries.length === 1 ? "1 entry" : `${history.entries.length} entries`}`] : []),
    ...Object.keys(data ?? {}).map((key) => `Saved ${SCREEN_DATA[key].name}`),
    ...(files?.files.length ? [count(files.files.length, "file")] : []),
    ...(documents?.length ? [count(documents.length, "document and team board", "documents and team boards")] : []),
  ];
}

/* ---------- The browser ---------- */

/** Keys that became files. Old exports still hold them, and they are read into files. */
const FILE_KEYS = new Map(Object.entries(KINDS).flatMap(([kind, { legacy }]) => (legacy && "storage" in legacy ? [[legacy.storage, kind] as const] : [])));

/* ---------- The .totum file ---------- */

/** The file's bytes. Sharing links go only into a sealed backup, because a link is the key to a document. */
export async function packBackup({ files, documents, ...rest }: Backup, secret: string | Lock = "", at = new Date()): Promise<Blob> {
  const { pack, sealBackup } = await import("@/bridge/backup");
  const json: Record<string, unknown> = { manifest: JSON.parse(writeBackup({ ...rest }, at)) };
  const bytes: Record<string, Uint8Array> = {};
  if (files) {
    json.files = { folders: files.folders, files: files.files.map((file) => ({ ...file, content: undefined })) };
    for (const { id, content } of files.files) json[`files/${id}`] = { content };
  }
  if (documents) {
    json.documents = documents.map(({ info }) => (secret ? info : { ...info, secret: undefined, role: "edit", synced: true }));
    for (const { info, state } of documents) bytes[`documents/${info.id}`] = state;
  }
  const packed = pack({ json, bytes });
  return secret ? sealBackup(packed, secret) : new Blob([packed]);
}

export const needsPassphrase = async (file: Blob) => (await import("@/bridge/backup")).isSealed(new Uint8Array(await file.slice(0, 6).arrayBuffer()));

/** Checks a whole backup of either form before anything is changed. */
export async function openBackupFile(file: Blob, passphrase = ""): Promise<Backup> {
  const { isSealed, isZip, MOST_BACKUP, openBackup, unpack } = await import("@/bridge/backup");
  if (file.size > MOST_BACKUP) throw new Error("This file is too large to be a TotumForge backup.");
  let bytes = new Uint8Array(await file.arrayBuffer());
  if (isSealed(bytes)) bytes = await openBackup(bytes, passphrase);
  else if (!isZip(bytes)) return readBackup(new TextDecoder().decode(bytes));
  const damaged = () => new Error("This backup is damaged.");
  let parts;
  try {
    parts = unpack(bytes);
  } catch {
    throw damaged();
  }
  const { manifest, files: list, documents } = parts.json as { manifest?: Record<string, unknown>; files?: { folders: unknown; files: { id: string }[] }; documents?: SavedDocument["info"][] };
  if (!manifest) throw damaged();
  const given = { ...manifest };
  if (list) {
    if (!Array.isArray(list.files)) throw damaged();
    given.files = { folders: list.folders, files: list.files.map((meta) => ({ ...meta, content: (parts.json[`files/${meta.id}`] as { content?: unknown } | undefined)?.content })) };
  }
  // A backup of documents alone has nothing else to read.
  const backup: Backup = Object.keys(given).some((key) => key in SECTIONS || key === "data" || key === "files") ? readBackup(JSON.stringify(given), Infinity) : {};
  if (documents) {
    if (!Array.isArray(documents)) throw damaged();
    backup.documents = documents.map((info) => {
      const state = parts.bytes[`documents/${info?.id}`];
      if (!state || typeof info.id !== "string" || typeof info.title !== "string" || (info.kind !== "document" && info.kind !== "board")) throw damaged();
      return { info, state };
    });
  }
  return backup;
}

/** The file store is loaded only when a backup is made or read, so that no page carries it. */
async function store() {
  const [{ workspace }, { bringOldSaves, legacyId }, { changed }, { collab }] = await Promise.all([
    import("@/bridge/workspace"),
    import("@/visual/workspace/migrate"),
    import("@/visual/workspace/files"),
    import("@/bridge/collab"),
  ]);
  return { workspace, bringOldSaves, legacyId, changed, collab };
}

export async function currentBackup(): Promise<Backup> {
  const { workspace, bringOldSaves, collab } = await store();
  await bringOldSaves();
  return {
    prefs: prefs.get(),
    library: currentLibrary(),
    workspaces: workspaces.read(),
    pipelines: pipelines.read(),
    history: history.read(),
    data: Object.fromEntries(Object.entries(screenData(localStorage)).filter(([key]) => !FILE_KEYS.has(key))),
    files: await workspace.exportAll(),
    documents: await collab.exportAll(),
  };
}

/**
 * Files from a backup that clash with different ones already here get new IDs, unless they replace them.
 * One that is exactly the same as what is here is not added twice.
 */
async function asCopies(workspace: Awaited<ReturnType<typeof store>>["workspace"], files: Exported) {
  const ids = new Map<string, string>();
  const here = new Map((await workspace.exportAll()).files.map((file) => [file.id, file]));
  const added = files.files.filter((file) => {
    const same = here.get(file.id);
    if (!same) return true;
    if (same.name === file.name && JSON.stringify(same.content) === JSON.stringify(file.content)) return false;
    ids.set(file.id, crypto.randomUUID());
    return true;
  });
  const { remapRefs } = await import("@/bridge/backup");
  return { ids, files: { folders: files.folders, files: added.map((file) => ({ ...file, id: ids.get(file.id) ?? file.id, content: remapRefs(file.content, ids) })) } };
}

/**
 * Puts back what the file holds. Settings and what screens keep are replaced. Files and documents are added,
 * beside any that differ, unless `replace` is set. The caller reloads the page afterwards, because open
 * screens keep their own copy of what they saved.
 */
export async function applyBackup(given: Backup, { replace = false } = {}) {
  const { workspace, legacyId, changed, collab } = await store();
  const backup = { ...given };
  if (backup.files && !replace) {
    const copies = await asCopies(workspace, backup.files);
    backup.files = copies.files;
    // What is kept about a file, such as a reading place, follows its copy.
    if (backup.data && copies.ids.size) backup.data = (await import("@/bridge/backup")).remapRefs(backup.data, copies.ids) as Record<string, unknown>;
  }
  // The only writes that report a full storage, so they go first and are put back if one fails.
  const before = Object.keys(backup.data ?? {}).map((key) => [key, localStorage.getItem(key)] as const);
  try {
    for (const [key, value] of Object.entries(backup.data ?? {})) localStorage.setItem(key, JSON.stringify(value));
  } catch {
    for (const [key, value] of before) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
    throw new Error("This browser could not save. Its storage may be full or turned off.");
  }
  if (backup.prefs) savePrefs(backup.prefs);
  if (backup.workspaces) workspaces.update(() => backup.workspaces!);
  if (backup.pipelines) pipelines.update(() => backup.pipelines!);
  if (backup.history) history.update(() => backup.history!);
  if (backup.library) updateLibrary(() => backup.library!);
  await librarySaved();
  if (backup.files) await workspace.importAll(backup.files);
  if (backup.documents) await collab.importAll(backup.documents, { replace });
  for (const [key, content] of Object.entries(backup.data ?? {})) {
    const kind = FILE_KEYS.get(key);
    if (!kind || backup.files) continue;
    const id = legacyId(kind);
    if (await workspace.get(id)) await workspace.write(id, content);
    else await workspace.create(kind, { id, name: `My ${KINDS[kind]!.label.toLowerCase()}`, content });
  }
  changed();
}
