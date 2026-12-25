import { createStore } from "./store";
import { tools, type EngineFile, type OptionValues, type ToolDeclaration } from "@/bridge";
import { POPULAR } from "./categories";

/** Which layers are open, and messages between parts of the page that do not know each other. */

/* ---------- Search ---------- */

export interface Picker {
  title: string;
  from: readonly ToolDeclaration[];
  pick: (tool: ToolDeclaration) => void;
}
/** False when closed. A picker limits the search to one job, such as choosing where to send output. */
export const palette = createStore<false | true | Picker>(false);
export const customizeOpen = createStore(false);
/** True while the user moves and resizes the parts of the home page. */
export const arranging = createStore(false);
export const shortcutsOpen = createStore(false);

/* ---------- Toast ---------- */

export interface ToastMessage {
  id: number;
  text: string;
  undo?: () => void;
}
export const toastMessage = createStore<ToastMessage | null>(null);
let toastId = 0;
export const toast = (text: string, undo?: () => void) => toastMessage.set({ id: ++toastId, text, undo });

/* ---------- Smart box on the home page ---------- */

export interface Incoming {
  text: string;
  files: EngineFile[];
  /** The tool whose panel the files were dropped on. */
  at?: string;
}
export const NOTHING: Incoming = { text: "", files: [] };
export const smartInput = createStore<Incoming>(NOTHING);

/* ---------- The tool on screen ---------- */

export interface ActiveTool {
  slug: string;
  run?: () => void;
  copy?: () => void;
  download?: () => void;
  /** Returns false when the tool cannot take these files. */
  addFiles?: (files: EngineFile[]) => boolean;
  setText?: (text: string) => void;
}
export const activeTool = createStore<ActiveTool | null>(null);

/* ---------- Search ranking ---------- */

/** True when two words differ by one letter, or by two letters swapped. */
export function isNear(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (x: string, from: number) => x.slice(from);
  return (
    rest(a, i + 1) === rest(b, i + 1) ||
    rest(a, i) === rest(b, i + 1) ||
    rest(a, i + 1) === rest(b, i) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(a, i + 2) === rest(b, i + 2))
  );
}

function score(tool: ToolDeclaration, query: string): number {
  const name = tool.name.toLowerCase();
  if (name === query) return 100;
  if (tool.aliases.includes(query)) return 95;
  if (name.startsWith(query)) return 90;
  if (tool.aliases.some((alias) => alias.startsWith(query))) return 80;
  if (name.split(" ").some((word) => word.startsWith(query))) return 75;
  if (name.includes(query)) return 60;
  if (tool.aliases.some((alias) => alias.includes(query))) return 55;
  const everything = [name, ...tool.aliases, tool.description.toLowerCase()].join(" ");
  const words = query.split(/\s+/);
  if (words.every((word) => everything.includes(word))) return 40;
  const close = (word: string) => word.length >= 5 && everything.split(/[^\p{L}\p{N}]+/u).some((other) => isNear(word, other));
  return words.every((word) => everything.includes(word) || close(word)) ? 30 : 0;
}

/** Best match first. Pinned and recent tools win ties. */
export function searchTools(query: string, from: readonly ToolDeclaration[] = tools, favored: string[] = []): ToolDeclaration[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...from];
  // Among equal matches, the tools people reach for most come first.
  const bonus = (tool: ToolDeclaration) =>
    (favored.includes(tool.slug) ? 3 : 0) + (POPULAR.includes(tool.slug) ? 0.5 : 0) + (tool.name.toLowerCase().includes(q) ? 0.25 : 0);
  return from
    .map((tool) => ({ tool, score: score(tool, q) }))
    .filter((match) => match.score)
    .sort((a, b) => b.score + bonus(b.tool) - a.score - bonus(a.tool))
    .map((match) => match.tool);
}

/** "png to webp" opens a converter with the format already chosen. */
export function findConversion(query: string): { tool: ToolDeclaration; options: OptionValues; label: string } | null {
  const match = /^(\w+)\s+(?:to\s+|as\s+)?(\w+)$/.exec(query.trim().toLowerCase());
  if (!match) return null;
  const type = (name: string) => `image/${name === "jpg" ? "jpeg" : name}`;
  const target = match[2] === "jpg" ? "jpeg" : match[2];
  // The general converter comes before the ones that only offer the format on the way.
  for (const tool of [...tools].sort((a, b) => Number(POPULAR.includes(b.slug)) - Number(POPULAR.includes(a.slug)))) {
    const input = tool.inputs[0];
    const format = tool.options.find((option) => option.id === "format");
    if (input?.kind !== "files" || format?.type !== "choice") continue;
    const choice = format.choices.find((c) => c.value === target);
    if (choice && (input.accept.includes(type(match[1])) || ["image", "photo"].includes(match[1])))
      return { tool, options: { format: target }, label: `Save as ${choice.label}` };
  }
  return null;
}
