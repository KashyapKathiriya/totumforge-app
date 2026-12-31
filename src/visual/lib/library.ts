import { cleanOptions, getTool, type OptionValues, type ToolDeclaration } from "@/bridge";
import { createStore } from "./store";
import { DEFAULT_KEYS, type KeyAction } from "./keys";

/** Things the user collects: bench, recent tools, presets and shortcuts. Kept in IndexedDB. */
export interface Preset {
  name: string;
  options: OptionValues;
}
export interface Library {
  /** Pinned tools, in order. They are the tabs on the home page. */
  bench: string[];
  recent: string[];
  presets: Record<string, Preset[]>;
  keys: Record<KeyAction, string>;
  listView: "compact" | "details";
  /** How much of a tool the input takes, in percent, where the user moved the divider. */
  splits: Record<string, number>;
  /** Categories and tools left out of browsing lists. Search still finds them, and Settings brings them back. */
  hidden: { categories: string[]; tools: string[] };
}

export const DEFAULT_LIBRARY: Library = {
  bench: ["json-formatter", "image-converter", "pdf-merge", "word-counter", "password-generator"],
  recent: [],
  presets: {},
  keys: DEFAULT_KEYS,
  listView: "details",
  splits: {},
  hidden: { categories: [], tools: [] },
};
/** A preset's options as they are saved: everything the tool declares, apart from secrets such as passwords. */
export function presetOptions(tool: Pick<ToolDeclaration, "options">, given: OptionValues): OptionValues {
  const secret = new Set(tool.options.filter((option) => option.type === "text" && option.secret).map((option) => option.id));
  return Object.fromEntries(Object.entries(cleanOptions(tool, given)).filter(([id]) => !secret.has(id)));
}

const VERSION = 1;
const MAX_RECENT = 12;
export const MIN_SPLIT = 20;

/** Null on the server, and until the saved library arrives. */
export const library = createStore<Library | null>(null);
/** What to use before the library has loaded. */
export const currentLibrary = () => library.get() ?? DEFAULT_LIBRARY;

const strings = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** The bench used to come with every tool. Someone who never changed it gets the short one. */
const OLD_BENCH = [...DEFAULT_LIBRARY.bench, "url-encoder", "base64-converter", "uuid-generator", "text-cleaner", "ocr-extract"].join();

/** Accepts anything and drops what this version cannot use, such as a tool that no longer exists. */
export function cleanLibrary(input: unknown): Library {
  const given = isObject(input) ? input : {};
  const known = (slug: unknown): slug is string => typeof slug === "string" && Boolean(getTool(slug));
  // The first version saved each tool with a size.
  const bench = Array.isArray(given.bench) ? given.bench.map((item) => (isObject(item) ? item.slug : item)).filter(known) : DEFAULT_LIBRARY.bench;
  return {
    bench: bench.join() === OLD_BENCH ? DEFAULT_LIBRARY.bench : [...new Set(bench)],
    recent: [...new Set(strings(given.recent).filter(known))].slice(0, MAX_RECENT),
    presets: Object.fromEntries(
      Object.entries(isObject(given.presets) ? given.presets : {})
        .filter(([slug, list]) => known(slug) && Array.isArray(list))
        .map(([slug, list]) => [
          slug,
          (list as unknown[])
            .filter((preset): preset is Preset => isObject(preset) && typeof preset.name === "string" && isObject(preset.options))
            .map(({ name, options }) => ({ name: name.slice(0, 40), options: presetOptions(getTool(slug)!, options) })),
        ]),
    ),
    keys: Object.fromEntries(
      Object.entries(DEFAULT_KEYS).map(([action, key]) => {
        const saved = isObject(given.keys) ? given.keys[action] : null;
        return [action, typeof saved === "string" && saved.length < 40 ? saved : key];
      }),
    ) as Library["keys"],
    listView: given.listView === "compact" ? "compact" : "details",
    hidden: {
      categories: [...new Set(strings(isObject(given.hidden) ? given.hidden.categories : []))].slice(0, 40),
      tools: [...new Set(strings(isObject(given.hidden) ? given.hidden.tools : []).filter(known))],
    },
    splits: Object.fromEntries(
      Object.entries(isObject(given.splits) ? given.splits : {}).filter(
        (entry): entry is [string, number] => known(entry[0]) && typeof entry[1] === "number" && entry[1] >= MIN_SPLIT && entry[1] <= 100 - MIN_SPLIT,
      ),
    ),
  };
}

/* ---------- IndexedDB ---------- */

export const DATABASE = "totumforge";
const STORE = "library";

const settle = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

let database: Promise<IDBDatabase> | null = null;
function openDatabase(): Promise<IDBDatabase> {
  return (database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));
}
const read = async () => settle((await openDatabase()).transaction(STORE).objectStore(STORE).get("main"));
const write = async (value: Library) =>
  settle(
    (await openDatabase())
      .transaction(STORE, "readwrite")
      .objectStore(STORE)
      .put({ version: VERSION, ...value }, "main"),
  );

/* ---------- The first version saved favorites and recent tools in localStorage ---------- */

const OLD_IDS: Record<string, string> = {
  json: "json-formatter",
  pdf: "pdf-merge",
  image: "image-converter",
  words: "word-counter",
  clean: "text-cleaner",
  base64: "base64-converter",
  url: "url-encoder",
  password: "password-generator",
  uuid: "uuid-generator",
  ocr: "ocr-extract",
};
export function importOldSettings(storage: Pick<Storage, "getItem">): Library {
  const list = (key: string) => {
    try {
      return strings(JSON.parse(storage.getItem(key) ?? "[]")).flatMap((id) => OLD_IDS[id] ?? []);
    } catch {
      return [];
    }
  };
  const favorites = list("totumforge:favorites");
  return cleanLibrary({
    ...DEFAULT_LIBRARY,
    recent: list("totumforge:recent"),
    ...(favorites.length ? { bench: favorites } : {}),
  });
}

/* ---------- Loading and saving ---------- */

/** Changes made before the saved library arrives. They are added to it, so they never replace it. */
let waiting: ((current: Library) => Library)[] = [];
function loaded(saved: Library) {
  library.set(saved);
  const changes = waiting;
  waiting = [];
  changes.forEach(updateLibrary);
}

let channel: BroadcastChannel | null = null;
let canSave = true;

export function startLibrary(): () => void {
  let stopped = false;
  const load = async () => {
    try {
      const saved = await read();
      if (stopped) return;
      loaded(saved ? cleanLibrary(saved) : importOldSettings(localStorage));
    } catch {
      // Some private windows have no database. The app still works, it just forgets.
      canSave = false;
      loaded(currentLibrary());
    }
  };
  void load();
  channel = new BroadcastChannel("totumforge:library");
  channel.onmessage = () => void load();
  return () => {
    stopped = true;
    channel?.close();
    channel = null;
  };
}

let saving = Promise.resolve();
/** Resolves once every change so far is on disk, such as before the page reloads. */
export const librarySaved = () => saving;
export function updateLibrary(change: (current: Library) => Library) {
  const current = library.get();
  if (!current) return void waiting.push(change);
  const next = change(current);
  library.set(next);
  if (!canSave) return;
  // One at a time, so an older copy never lands on a newer one.
  saving = saving.then(async () => {
    try {
      await write(next);
      channel?.postMessage("changed");
    } catch {
      canSave = false;
    }
  });
}

/* ---------- Changes ---------- */

export const isPinned = (slug: string, bench = currentLibrary().bench) => bench.includes(slug);
export const pin = (slug: string, at?: number) =>
  updateLibrary((l) => (isPinned(slug, l.bench) ? l : { ...l, bench: l.bench.toSpliced(at ?? l.bench.length, 0, slug) }));
export const unpin = (slug: string) => updateLibrary((l) => ({ ...l, bench: l.bench.filter((other) => other !== slug) }));

const toggled = (list: string[], item: string, on: boolean) => (on ? [...new Set([...list, item])] : list.filter((other) => other !== item));
export const hideCategory = (id: string, on: boolean) =>
  updateLibrary((l) => ({ ...l, hidden: { ...l.hidden, categories: toggled(l.hidden.categories, id, on) } }));
export const hideTool = (slug: string, on: boolean) =>
  updateLibrary((l) => ({ ...l, hidden: { ...l.hidden, tools: toggled(l.hidden.tools, slug, on) } }));

export const saveSplit = (slug: string, share: number) => updateLibrary((l) => ({ ...l, splits: { ...l.splits, [slug]: share } }));

export const addRecent = (slug: string) => {
  if (currentLibrary().recent[0] === slug) return;
  updateLibrary((l) => ({ ...l, recent: [slug, ...l.recent.filter((s) => s !== slug)].slice(0, MAX_RECENT) }));
};
export const savePreset = (slug: string, { name, options }: Preset) => {
  const preset = { name, options: presetOptions(getTool(slug)!, options) };
  updateLibrary((l) => ({
    ...l,
    presets: { ...l.presets, [slug]: [...(l.presets[slug] ?? []).filter((p) => p.name !== name), preset] },
  }));
};
export const deletePreset = (slug: string, name: string) =>
  updateLibrary((l) => ({ ...l, presets: { ...l.presets, [slug]: (l.presets[slug] ?? []).filter((p) => p.name !== name) } }));
