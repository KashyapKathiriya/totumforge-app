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
/** True while the user moves and resizes the parts of the home page. */
export const arranging = createStore(false);
export const shortcutsOpen = createStore(false);

/* ---------- Toast ---------- */

export interface ToastMessage {
  id: number;
  text: string;
  undo?: () => void;
  /** What the button says. */
  action: string;
}
export const toastMessage = createStore<ToastMessage | null>(null);
let toastId = 0;
export const toast = (text: string, undo?: () => void, action = "Undo") => toastMessage.set({ id: ++toastId, text, undo, action });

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

/** Words that say nothing about which tool is wanted. */
const FILLER = new Set("a an the i my me to of for in on how do can want need make please some this it into from with".split(" "));
/** Everyday words and the ones tools are named with. Any word in a group stands for the others. */
const SAME_MEANING = [
  ["smaller", "shrink", "compress", "reduce"],
  ["photo", "picture", "image"],
  ["join", "merge", "combine"],
  ["cut", "trim", "crop", "shorten"],
  ["change", "convert", "turn"],
  ["delete", "remove", "strip", "erase"],
  ["sound", "audio", "music"],
  ["movie", "video", "clip"],
];

/** For a sentence such as "make my photo smaller": every word that matters, or one that means the same. */
function meaningScore(tool: ToolDeclaration, query: string): number {
  const wanted = query.split(/\s+/).filter((word) => word && !FILLER.has(word));
  if (!wanted.length) return 0;
  const name = tool.name.toLowerCase();
  const all = [name, ...tool.aliases, tool.description.toLowerCase()].join(" ").split(/[^\p{L}\p{N}]+/u);
  let points = 0;
  for (const word of wanted) {
    const forms = SAME_MEANING.find((group) => group.includes(word)) ?? [word];
    if (!forms.some((form) => all.some((other) => other.startsWith(form)))) return 0;
    // A match in the name counts for more than one in the description.
    points += forms.some((form) => name.includes(form)) ? 2 : 1;
  }
  // Scaled so that how well a tool fits outweighs being pinned or popular.
  return points * 4;
}

/** A size such as "20kb", or a bare number. It is a setting for the tool, not part of its name. */
const AMOUNT = /((^|\s)(to|under|below|in))?(^|\s)\d+(\.\d+)?\s*(kb|mb)?(?=\s|$)/g;
/** Words so many tools share that matching one of them alone says nothing. */
const GENERIC = new Set("calculator converter maker generator editor viewer builder check checker tool online free app file".split(" "));

/** "pfd" for "pdf": the same letters with one neighbouring pair exchanged. */
const isSwap = (a: string, b: string) => a.length >= 3 && a.length === b.length && a !== b && isNear(a, b) && [...a].sort().join("") === [...b].sort().join("");

/** The closest tools when no tool has every word: most words matched, at least half of them. */
function partialScore(tool: ToolDeclaration, query: string): number {
  const wanted = query.split(/\s+/).filter((word) => word && !FILLER.has(word));
  const name = tool.name.toLowerCase();
  const all = [name, ...tool.aliases, tool.description.toLowerCase()].join(" ").split(/[^\p{L}\p{N}]+/u);
  // Exchanged letters are only guessed against what a tool is called, or "gpa" would find "gap".
  const titles = [name, ...tool.aliases].join(" ").split(/[^\p{L}\p{N}]+/u);
  let points = 0;
  let matched = 0;
  let telling = false;
  for (const word of wanted) {
    const forms = SAME_MEANING.find((group) => group.includes(word)) ?? [word];
    const hit = forms.some((form) => all.some((other) => other.startsWith(form) || (form.length >= 5 && isNear(form, other))) || titles.some((other) => isSwap(form, other)));
    if (!hit) continue;
    matched++;
    telling ||= !GENERIC.has(word);
    points += forms.some((form) => name.includes(form)) ? 12 : 10;
  }
  return telling && matched * 2 >= wanted.length ? points : 0;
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
  const rank = (by: typeof score, text = q) => from.map((tool) => ({ tool, score: by(tool, text) })).filter((match) => match.score);
  let matches = rank(score);
  // Only when the words as typed find nothing is their meaning tried, then without sizes, then word by word.
  if (!matches.length) matches = rank(meaningScore);
  const words = q.replace(AMOUNT, " ").trim();
  if (!matches.length && words && words !== q) matches = rank(score, words);
  if (!matches.length && words && words !== q) matches = rank(meaningScore, words);
  if (!matches.length) matches = rank(partialScore, words);
  return matches
    .sort((a, b) => b.score + bonus(b.tool) - a.score - bonus(a.tool))
    .map((match) => match.tool);
}

type Ready = { tool: ToolDeclaration; options: OptionValues; label: string };

/** "compress image to 20kb" opens the compressor with the size already filled in. */
function findSize(query: string): Ready | null {
  const size = /(\d+(?:\.\d+)?)\s*(kb|mb)\b/.exec(query);
  // Making a file bigger is a different job, which the compressor cannot do.
  if (!size || /increase|enlarge|bigger/.test(query)) return null;
  const slug = /pdf/.test(query) ? "pdf-compress" : /image|photo|picture|jpe?g|png|webp/.test(query) ? "image-compressor" : null;
  const tool = slug && tools.find((each) => each.slug === slug);
  const target = Math.round(Number(size[1]) * (size[2] === "mb" ? 1000 : 1));
  if (!tool || target < 10 || target > 20_000) return null;
  return { tool, options: { by: "size", target }, label: `Aim for ${size[1]} ${size[2]!.toUpperCase()}` };
}

/** "png to webp" opens a converter with the format already chosen. */
export function findConversion(query: string): Ready | null {
  const sized = findSize(query.trim().toLowerCase());
  if (sized) return sized;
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
