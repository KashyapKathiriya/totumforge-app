import Papa from "papaparse";
import { ToolError, type RunTool } from "../../core/contract";
import { parseJson, readJsonText, writeJsonText, type JsonText } from "../../core/json";
import { count, textOutput } from "../../core/text";

type Row = Map<string, string>;
/** The value as written, so that a 20-digit id keeps every digit. */
function cellText(node: JsonText): string {
  if (typeof node !== "string") return writeJsonText(node, "");
  if (/^-?\d{16,}$/.test(node)) return node;
  const value: unknown = JSON.parse(node);
  return value === null ? "" : String(value);
}
const MAX_ROWS = 10_000;
const MAX_OUTPUT = 5_000_000;
const SLOT = /\{\{[ \t]*([^{}|\n]+?)[ \t]*((?:\|[^{}|\n]*)*)\}\}/g;

function readTable(source: string): { names: string[]; rows: Row[] } {
  const text = source.replace(/^\uFEFF/, "").trim();
  if (text.startsWith("[") || text.startsWith("{")) {
    const data = parseJson(text);
    const list = Array.isArray(data) ? data : [data];
    if (!list.every((item) => item && typeof item === "object" && !Array.isArray(item)))
      throw new ToolError("invalid_input", "The JSON is not a list of objects.", { fix: 'Use a form like [{"name": "Ana"}].' });
    const written = readJsonText(text);
    const items = typeof written === "object" && "list" in written ? written.list : [written];
    const rows = items.map(
      (item) =>
        new Map(typeof item === "object" && "map" in item ? item.map.map(([key, value]) => [JSON.parse(key) as string, cellText(value)]) : []),
    );
    return { names: [...new Set(rows.flatMap((row) => [...row.keys()]))], rows };
  }
  const header = text.split("\n", 1)[0];
  const delimiter = header.includes("\t") ? "\t" : header.includes(",") ? "," : header.includes(";") ? ";" : header.includes("|") ? "|" : ",";
  const parsed = Papa.parse<string[]>(text, { delimiter, skipEmptyLines: "greedy" });
  const bad = parsed.errors.find((error) => error.type === "Quotes");
  if (bad)
    throw new ToolError("invalid_input", `The table has a quote that is never closed, near row ${(bad.row ?? 0) + 1}.`, {
      fix: "Close the quote, or double it inside a quoted cell.",
    });
  const [first, ...body] = parsed.data;
  const names = first.map((name) => name.trim());
  const repeat = names.find((name, i) => name && names.indexOf(name) !== i);
  if (repeat) throw new ToolError("invalid_input", `Two columns are called ${repeat}.`, { fix: "Give each column its own name." });
  return { names, rows: body.map((cells) => new Map(names.map((name, i) => [name, cells[i] ?? ""]))) };
}

function filter(value: string, spec: string): string {
  const [name, ...rest] = spec.split(":");
  switch (name.trim()) {
    case "upper":
      return value.toUpperCase();
    case "lower":
      return value.toLowerCase();
    case "title":
      return value.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase());
    case "trim":
      return value.trim();
    case "default":
      return value || rest.join(":");
    default:
      throw new ToolError("invalid_input", `There is no filter called "${name.trim()}".`, { fix: "Use upper, lower, title, trim or default:text." });
  }
}

export const run: RunTool = (inputs, options, { signal }) => {
  const template = String(inputs.template ?? "");
  const table = String(inputs.table ?? "");
  if (!template.trim()) throw new ToolError("invalid_input", "There is no template.", { fix: "Write text with slots like {{name}}." });
  if (!table.trim()) throw new ToolError("invalid_input", "There is no table.", { fix: "Paste rows with a header line of column names." });
  if (template.length > 200_000 || table.length > 5_000_000)
    throw new ToolError("too_large", "This is too large to fill.", { fix: "Use a shorter template or a smaller table." });
  const { names, rows } = readTable(table);
  if (!rows.length)
    throw new ToolError("invalid_input", "The table has column names but no rows.", { fix: "Add at least one row under the header." });
  if (rows.length > MAX_ROWS)
    throw new ToolError("too_large", `The table has ${count(rows.length, "row")}.`, { fix: "Fill at most 10,000 rows at a time." });

  const used = new Set([...template.matchAll(SLOT)].map((m) => m[1]));
  if (!used.size)
    throw new ToolError("invalid_input", "The template has no slots.", {
      fix: `Put a column name in double braces, such as {{${names[0] || "name"}}}.`,
    });
  const unknown = [...used].filter((name) => name !== "#" && !names.includes(name));
  if (unknown.length && options.missing === "stop")
    throw new ToolError("invalid_input", `The table has no column called ${unknown.join(", ")}.`, {
      fix: `Use one of: ${names.join(", ")}. Or change Unknown slots.`,
    });

  const results: string[] = [];
  let size = 0;
  for (const [i, row] of rows.entries()) {
    signal.throwIfAborted();
    const filled = template.replace(SLOT, (whole, name: string, filters: string) => {
      if (name === "#") return String(i + 1);
      if (!row.has(name) && !names.includes(name) && options.missing === "keep") return whole;
      return filters
        .split("|")
        .slice(1)
        .reduce(filter, row.get(name) ?? "");
    });
    size += filled.length;
    if (size > MAX_OUTPUT) throw new ToolError("too_large", "The result would be over 5 million characters.", { fix: "Fill fewer rows at a time." });
    results.push(filled);
  }
  const between = { blank: "\n\n", line: "\n", rule: "\n\n---\n\n" }[String(options.between)]!;
  const facts = [count(rows.length, "row"), count(used.size, "slot")];
  const unused = names.filter((name) => name && !used.has(name));
  if (unused.length) facts.push(`Not used: ${unused.slice(0, 6).join(", ")}`);
  return { ...textOutput(results.join(between), facts), wrap: true };
};
