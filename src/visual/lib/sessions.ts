import { useCallback } from "react";
import { cleanOptions, defaultOptions, getTool, type EngineFile, type OptionValues, type Output, type ToolErrorInfo } from "@/bridge";
import { createStore } from "./store";
import { useStore } from "./useStore";

/** What is open in each tool. It lasts until the tab closes and is never saved. */
export interface FileEntry {
  id: number;
  file: EngineFile;
  fields: Record<string, string>;
  /** "ready" with an output means that the output is only a preview. */
  status: "ready" | "waiting" | "running" | "done" | "failed" | "outdated";
  progress?: { fraction: number; label?: string };
  output?: Output;
  error?: ToolErrorInfo;
}
export interface Session {
  /** Text, or one file, for each text input. */
  inputs: Record<string, string | EngineFile>;
  files: FileEntry[];
  options: OptionValues;
  /** How downloaded results are named, such as "{name}-{width}". Empty keeps the tool's names. */
  pattern?: string;
}

const sessions = createStore<Record<string, Session>>({});
const NONE = {};

const blank = (slug: string): Session => {
  const tool = getTool(slug)!;
  return {
    inputs: Object.fromEntries(tool.inputs.filter((input) => input.kind === "text").map((input) => [input.id, ""])),
    files: [],
    options: defaultOptions(tool),
  };
};
// The same blank session every time, so an untouched tool does not render twice.
const blanks = new Map<string, Session>();
const blankFor = (slug: string) => blanks.get(slug) ?? (blanks.set(slug, blank(slug)), blanks.get(slug)!);

export const allSessions = () => sessions.get();
export const useAllSessions = () => useStore(sessions, NONE as Record<string, Session>);

export const getSession = (slug: string) => sessions.get()[slug] ?? blankFor(slug);

export function changeSession(slug: string, change: Partial<Session> | ((current: Session) => Partial<Session>)) {
  sessions.set((all) => {
    const current = all[slug] ?? blankFor(slug);
    return { ...all, [slug]: { ...current, ...(typeof change === "function" ? change(current) : change) } };
  });
}

export function useSession(slug: string) {
  const session = useStore(sessions, NONE as Record<string, Session>)[slug] ?? blankFor(slug);
  const change = useCallback((next: Parameters<typeof changeSession>[1]) => changeSession(slug, next), [slug]);
  return [session, change] as const;
}

let nextId = 1;
export const toEntries = (files: EngineFile[]): FileEntry[] => files.map((file) => ({ id: nextId++, file, fields: {}, status: "ready" }));

/** Fills a tool before opening it, for example with the output of another tool. */
export function prepare(slug: string, given: { text?: string; files?: EngineFile[]; options?: OptionValues }) {
  const tool = getTool(slug)!;
  const input = tool.inputs[0];
  changeSession(slug, (session) => ({
    ...(given.options ? { options: cleanOptions(tool, { ...session.options, ...given.options }) } : {}),
    ...(input?.kind === "text" && given.text !== undefined ? { inputs: { ...session.inputs, [input.id]: given.text } } : {}),
    ...(input?.kind === "text" && given.files?.length ? { inputs: { ...session.inputs, [input.id]: given.files[0] } } : {}),
    ...(input?.kind === "files" && given.files ? { files: [...session.files, ...toEntries(given.files)] } : {}),
  }));
}
