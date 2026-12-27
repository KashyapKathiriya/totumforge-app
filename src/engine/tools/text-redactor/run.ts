import { ToolError, type RunTool } from "../../core/contract";
import { findSecrets } from "../../core/secrets";
import { count, textOutput } from "../../core/text";

type Kind = "SECRET" | "EMAIL" | "CARD" | "IBAN" | "PHONE" | "IP" | "WORD";
interface Find {
  start: number;
  end: number;
  kind: Kind;
}
const NAMES: Record<Kind, string> = {
  SECRET: "key or token",
  EMAIL: "email",
  CARD: "card number",
  IBAN: "bank account",
  PHONE: "phone number",
  IP: "IP address",
  WORD: "listed word",
};

const digits = (text: string) => text.replace(/\D/g, "");

/** The checksum that payment card numbers carry. */
function luhn(number: string) {
  let sum = 0;
  for (let i = 0; i < number.length; i++) {
    let d = Number(number[number.length - 1 - i]);
    if (i % 2) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
}
/** ISO 13616: move the first four to the end, turn letters into numbers, and take the rest mod 97. */
function iban(value: string) {
  const clean = value.replace(/ /g, "");
  if (clean.length < 15 || clean.length > 34) return false;
  let rest = 0;
  for (const char of clean.slice(4) + clean.slice(0, 4)) for (const d of String(parseInt(char, 36))) rest = (rest * 10 + Number(d)) % 97;
  return rest === 1;
}
/** People write other numbers right after a card or an account, so parts of a run are tried too, the longest first. */
function groupsIn(value: string, valid: (part: string) => boolean, anywhere: boolean): [number, number] | null {
  const breaks = [...value.matchAll(/[ -]/g)].map((match) => match.index);
  for (const start of anywhere ? [0, ...breaks.map((at) => at + 1)] : [0])
    for (const end of [value.length, ...breaks.toReversed()]) if (end > start && valid(value.slice(start, end))) return [start, end];
  return null;
}
function phone(value: string) {
  const n = digits(value).length;
  if (n < 7 || n > 15) return false;
  // Dates and long plain numbers are not phone numbers.
  if (/^\d{4}[-./ ]\d{1,2}[-./ ]\d{1,2}$|^\d{1,2}[-./]\d{1,2}[-./]\d{4}$/.test(value)) return false;
  return value.startsWith("+") || /\(\d+\)/.test(value) || (/\d[ .-]\d/.test(value) && n >= 8) || /^0\d{9,10}$/.test(value);
}
const ipv4 = (value: string) => value.split(".").every((part) => Number(part) <= 255);
const ipv6 = (value: string) => {
  const parts = value.split(":");
  const gap = value.includes("::");
  return (gap ? parts.length <= 9 : parts.length === 8) && value.split("::").length <= 2 && parts.filter(Boolean).length >= 2;
};

const PATTERNS: [Kind, string, RegExp, (value: string) => boolean][] = [
  ["EMAIL", "email", /(?<![\w.+%-])[\w.+%-]{1,64}@(?:[\p{L}\p{N}-]{1,63}\.){1,8}\p{L}{2,24}/gu, () => true],
  ["CARD", "card", /(?<![\w-])\d(?:[ -]?\d){12,18}(?![\w-])/g, (v) => /^[2-6]/.test(v) && digits(v).length >= 13 && luhn(digits(v))],
  ["IBAN", "iban", /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/g, iban],
  ["IP", "ip", /(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?![\w]|\.\d)/g, ipv4],
  ["IP", "ip", /(?<![\w:.])(?:[\da-fA-F]{0,4}:){2,8}[\da-fA-F]{0,4}(?![\w:])/g, ipv6],
  [
    "PHONE",
    "phone",
    /(?<![\w.+-])(?!\d{4}-\d\d-\d\d(?!\d))(?:\+\d{1,3}[ .-]?)?(?:\(\d{1,5}\)[ .-]?)?\d{1,12}(?:[ .-]\d{1,12}){0,5}(?![\w-]|[.:]\d)/g,
    phone,
  ],
];

const lines = (value: string) =>
  value
    .split(/[,\n]/)
    .map((part) => part.trim())
    .filter(Boolean);
const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "");
  if (!text.trim()) throw new ToolError("invalid_input", "There is no text to check.", { fix: "Paste the text you want to share." });
  if (text.length > 1_000_000) throw new ToolError("too_large", "This text is over 1 million characters.", { fix: "Redact it in smaller pieces." });

  const found: Find[] = [];
  for (const word of lines(String(options.words)).slice(0, 100))
    for (const match of text.matchAll(new RegExp(escape(word), "giu")))
      found.push({ start: match.index, end: match.index + match[0].length, kind: "WORD" });
  if (options.secret) found.push(...findSecrets(text).map((range) => ({ ...range, kind: "SECRET" as const })));
  for (const [kind, option, pattern, valid] of PATTERNS)
    if (options[option])
      for (const match of text.matchAll(pattern)) {
        const part = kind === "CARD" || kind === "IBAN" ? groupsIn(match[0], valid, kind === "CARD") : valid(match[0]) ? [0, match[0].length] : null;
        if (part) found.push({ start: match.index + part[0], end: match.index + part[1], kind });
      }

  // Earlier finds win where two overlap, and the longer one when both start together.
  const keep = new Set(lines(String(options.keep)).map((value) => value.toLowerCase()));
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: Find[] = [];
  for (const find of found) {
    const last = merged[merged.length - 1];
    if (last && find.start < last.end) last.end = Math.max(last.end, find.end);
    else merged.push({ ...find });
  }
  const chosen = merged.filter((find) => !keep.has(text.slice(find.start, find.end).toLowerCase()));

  const numbers = new Map<string, number>();
  const totals = new Map<Kind, number>();
  const tag = ({ start, end, kind }: Find) => {
    const key = `${kind}\n${text.slice(start, end)}`;
    if (!numbers.has(key)) {
      totals.set(kind, (totals.get(kind) ?? 0) + 1);
      numbers.set(key, totals.get(kind)!);
    }
    return `[${kind} ${numbers.get(key)}]`;
  };
  const tags = chosen.map(tag);
  const summary = [...totals].map(([kind, n]) => count(n, NAMES[kind], `${NAMES[kind]}${NAMES[kind].endsWith("s") ? "es" : "s"}`));
  const facts = chosen.length ? [count(chosen.length, "find"), ...summary] : ["Nothing found. Check by eye: names and addresses are not detected."];

  if (options.show === "list") {
    const rows = chosen.map((find, i) => {
      const line = text.slice(0, find.start).split("\n").length;
      return `${tags[i]}\tline ${line}\t${text.slice(find.start, find.end).replace(/\s+/g, " ")}`;
    });
    return textOutput(rows.join("\n") || "Nothing found.", facts);
  }
  let out = "";
  let at = 0;
  const marks: { start: number; end: number }[] = [];
  chosen.forEach((find, i) => {
    out += text.slice(at, find.start);
    const value = text.slice(find.start, find.end);
    const replacement = options.style === "blocks" ? "█".repeat(Math.min(12, value.length)) : options.style === "removed" ? "[removed]" : tags[i];
    marks.push({ start: out.length, end: out.length + replacement.length });
    out += replacement;
    at = find.end;
  });
  return { ...textOutput(out + text.slice(at), facts), wrap: true, marks };
};
