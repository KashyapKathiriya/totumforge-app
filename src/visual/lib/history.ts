import { cleanOptions, getTool, type OptionValues, type ToolDeclaration } from "@/bridge";
import { persisted } from "./persisted";

/**
 * What was run: the tool, its options, and the name and size of what went in. Never the contents.
 * Tools marked sensitive are left out, and secret options are never stored.
 */
export interface InputDetail {
  name: string;
  size: number;
}
export interface HistoryEntry {
  id: string;
  /** When it last ran, in milliseconds. */
  at: number;
  slug: string;
  options: OptionValues;
  inputs: InputDetail[];
}
export interface History {
  enabled: boolean;
  /** Newest first. */
  entries: HistoryEntry[];
}

export const MAX_ENTRIES = 100;
const MAX_INPUTS = 20;
const MAX_OPTION_TEXT = 2000;
/** Live tools run while you type, so runs close together on the same input are one entry. */
export const MERGE_WINDOW = 2 * 60_000;

/** The options that may be saved: everything the tool declares, apart from secrets. */
export function storedOptions(tool: Pick<ToolDeclaration, "options">, given: OptionValues): OptionValues {
  const cleaned = cleanOptions(tool, given);
  return Object.fromEntries(
    tool.options
      .filter((option) => !(option.type === "text" && option.secret))
      .map((option) => {
        const value = cleaned[option.id];
        return [option.id, typeof value === "string" ? value.slice(0, MAX_OPTION_TEXT) : value];
      }),
  );
}

interface Sized {
  name: string;
  blob: Blob;
}
/** Names and sizes only. Typed text is named after its box. */
export function describeInputs(tool: Pick<ToolDeclaration, "inputs">, values: Record<string, unknown>): InputDetail[] {
  return tool.inputs
    .flatMap((input): InputDetail[] => {
      const value = values[input.id];
      if (typeof value === "string") return value ? [{ name: input.label, size: new Blob([value]).size }] : [];
      const files = (Array.isArray(value) ? value : value ? [value] : []) as Sized[];
      return files.map((file) => ({ name: file.name.slice(0, 200), size: file.blob.size }));
    })
    .slice(0, MAX_INPUTS);
}

const sameNames = (a: InputDetail[], b: InputDetail[]) => a.length === b.length && a.every((input, i) => input.name === b[i].name);

export function addEntry(history: History, entry: HistoryEntry): History {
  if (!history.enabled) return history;
  const [last, ...rest] = history.entries;
  const merge = last && last.slug === entry.slug && entry.at - last.at < MERGE_WINDOW && sameNames(last.inputs, entry.inputs);
  return { ...history, entries: [merge ? { ...entry, id: last.id } : entry, ...(merge ? rest : history.entries)].slice(0, MAX_ENTRIES) };
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

export function cleanHistory(input: unknown): History {
  const given = isObject(input) ? input : {};
  const entries = (Array.isArray(given.entries) ? given.entries : []).flatMap((entry): HistoryEntry[] => {
    if (!isObject(entry) || typeof entry.id !== "string" || typeof entry.at !== "number" || typeof entry.slug !== "string") return [];
    const tool = getTool(entry.slug);
    if (!tool || tool.sensitive) return [];
    const inputs = (Array.isArray(entry.inputs) ? entry.inputs : [])
      .filter((item): item is InputDetail => isObject(item) && typeof item.name === "string" && typeof item.size === "number")
      .map(({ name, size }) => ({ name, size }));
    const options = storedOptions(tool, (isObject(entry.options) ? entry.options : {}) as OptionValues);
    return [{ id: entry.id, at: entry.at, slug: entry.slug, options, inputs }];
  });
  return { enabled: given.enabled !== false, entries: entries.slice(0, MAX_ENTRIES) };
}

export const history = persisted("totumforge:history", cleanHistory);

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function recordRun(tool: ToolDeclaration, options: OptionValues, values: Record<string, unknown>) {
  if (tool.sensitive || !history.read().enabled) return;
  const entry = { id: newId(), at: Date.now(), slug: tool.slug, options: storedOptions(tool, options), inputs: describeInputs(tool, values) };
  history.update((current) => addEntry(current, entry));
}
