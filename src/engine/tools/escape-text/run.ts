import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const SHORT: Record<string, string> = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", v: "\v", 0: "\0" };
/** Reads the backslash codes that JSON and JavaScript share. */
const unslash = (text: string) =>
  text.replace(/\\(u\{[\da-f]+\}|u[\da-f]{4}|x[\da-f]{2}|[\s\S])/gi, (whole, code: string) => {
    if (code.length > 1) {
      const point = parseInt(code.replace(/[^\da-f]/gi, ""), 16);
      return point <= 0x10ffff ? String.fromCodePoint(point) : whole;
    }
    return SHORT[code] ?? code;
  });
/** Takes the quotes off both ends, if there are any. */
const unwrap = (text: string, quote: string) => (text.length > 1 && text.startsWith(quote) && text.endsWith(quote) ? text.slice(1, -1) : text);

const escape: Record<string, (text: string) => string> = {
  json: (text) => JSON.stringify(text).slice(1, -1),
  js: (text) => JSON.stringify(text).slice(1, -1).replaceAll("'", "\\'").replaceAll("`", "\\`").replaceAll("${", "\\${"),
  sql: (text) => `'${text.replaceAll("'", "''")}'`,
  shell: (text) => `'${text.replaceAll("'", `'\\''`)}'`,
  regex: (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  csv: (text) => (/[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text),
  unicode: (text) => text.replace(/[^\x20-\x7e\n]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`),
};
const unescape: Record<string, (text: string) => string> = {
  json: (text) => unslash(unwrap(text, '"')),
  js: (text) => unslash(unwrap(unwrap(unwrap(text, '"'), "'"), "`")),
  sql: (text) => unwrap(text, "'").replaceAll("''", "'"),
  shell: (text) => unwrap(text.replaceAll(`'\\''`, "'"), "'"),
  regex: (text) => text.replace(/\\([.*+?^${}()|[\]\\/-])/g, "$1"),
  csv: (text) => (text.startsWith('"') ? unwrap(text, '"').replaceAll('""', '"') : text),
  unicode: (text) => text.replace(/\\u([\da-f]{4})/gi, (_, code: string) => String.fromCharCode(parseInt(code, 16))),
};

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.text ?? "");
  const work = (options.mode === "escape" ? escape : unescape)[String(options.target)];
  if (!work) throw new ToolError("internal", "Unknown kind of escaping.");
  const value = text ? work(text) : "";
  return { ...textOutput(value, [count(value.length, "character")]), wrap: true };
};
