import { XMLParser, XMLValidator } from "fast-xml-parser";
import Papa from "papaparse";
import { parse as parseToml } from "smol-toml";
import { parseAllDocuments } from "yaml";
import { ToolError } from "../../core/contract";
import { losesPrecision, parseJson } from "../../core/json";
import { bad, huge, isRecord, plain, typed, type Losses, type Value } from "./value";

export type Format = "json" | "yaml" | "toml" | "csv" | "tsv" | "xml" | "ini";
export interface ReadOptions {
  /** Read numbers, true, false and null out of CSV, XML and INI text. */
  types: boolean;
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Guesses the format from the shape of the text. */
export function detect(text: string): Format {
  const start = text.trimStart();
  if (start.startsWith("<")) return "xml";
  if (start.startsWith("{")) return "json";
  const lines = text.split("\n").filter((line) => line.trim() && !/^\s*[#;]/.test(line));
  const first = lines[0] ?? "";
  const header = /^\s*\[\[?[^\]\n,{}]*\]\]?\s*([#;].*)?$/.test(first);
  if (start.startsWith("[") && !header) return "json";
  if (header || /^\s*[\w."'-]+\s*=/.test(first)) {
    try {
      parseToml(text);
      return "toml";
    } catch {
      return "ini";
    }
  }
  if (lines.length > 1 && first.includes("\t") && !/^\s|^- |:\s/.test(first)) return "tsv";
  if (first.includes(",") && !/^\s*(- |[\w"' .-]+:(\s|$))/.test(first) && !/^[[{]/.test(first)) return "csv";
  return "yaml";
}

function delimited(text: string, delimiter: string, options: ReadOptions, losses: Losses): Value {
  const parsed = Papa.parse<string[]>(text.replace(/\n+$/, ""), { delimiter });
  if (parsed.errors.some((error) => error.type === "Quotes")) throw bad("A quote is never closed.", "Add the missing double quote.");
  const [head, ...body] = parsed.data;
  const used = new Set<string>();
  const names = head.map((name, i) => {
    let unique = name || `column${i + 1}`;
    for (let n = 2; used.has(unique); n++) unique = `${name || `column${i + 1}`}_${n}`;
    if (unique !== name) losses.add("Empty or repeated headings were renamed");
    used.add(unique);
    return unique;
  });
  if (head.length * body.length > 1_000_000) throw huge();
  // A blank line is not a record. With one column it may be an empty value.
  const records = names.length > 1 ? body.filter((row) => row.length > 1 || row[0]) : body;
  return records.map((row) => {
    if (row.length > names.length) losses.add("Cells beyond the last heading were dropped");
    return Object.fromEntries(names.map((name, i) => [name, options.types ? typed(row[i] ?? "") : (row[i] ?? "")]));
  });
}

function xml(text: string, options: ReadOptions, losses: Losses): Value {
  const valid = XMLValidator.validate(text, { allowBooleanAttributes: true });
  if (valid !== true) {
    const { msg, line, col } = valid.err;
    throw new ToolError("invalid_input", `This is not valid XML. It breaks at line ${line}.`, {
      fix: "Check that every tag is closed and every attribute is quoted.",
      at: { line, column: col },
      details: msg,
    });
  }
  if (text.includes("<!--")) losses.add("Comments are not kept");
  if (/<!DOCTYPE/i.test(text)) losses.add("The DOCTYPE is not kept");
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@",
    parseTagValue: false,
    parseAttributeValue: false,
    allowBooleanAttributes: true,
    ignoreDeclaration: true,
    ignorePiTags: true,
    // Without this, numbered characters such as &#233; stay as written.
    htmlEntities: true,
  });
  const convert = (value: Value): Value => {
    if (Array.isArray(value)) return value.map(convert);
    if (isRecord(value)) {
      if ("#text" in value && Object.keys(value).some((key) => !key.startsWith("@") && key !== "#text"))
        losses.add("The order of text mixed with tags is not kept");
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, convert(item)]));
    }
    return options.types && typeof value === "string" ? typed(value) : value;
  };
  return convert(plain(parser.parse(text), losses));
}

function unquote(value: string): [string, boolean] {
  // A comment may follow the closing quote.
  const quoted = /^(?:"((?:\\.|[^"\\])*)"|'([^']*)')(?:\s+[;#].*)?$/.exec(value);
  if (!quoted) return [value, false];
  return [quoted[2] ?? quoted[1].replace(/\\(["\\nt])/g, (_, c: string) => (c === "n" ? "\n" : c === "t" ? "\t" : c)), true];
}

function ini(text: string, options: ReadOptions, losses: Losses): Value {
  const root = new Map<string, Value | Map<string, Value>>();
  let section: Map<string, Value | Map<string, Value>> = root;
  for (const [i, raw] of text.split("\n").entries()) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith(";") || line.startsWith("#")) {
      losses.add("Comments are not kept");
      continue;
    }
    const header = /^\[(.*)\]\s*(?:[;#].*)?$/.exec(line);
    if (header) {
      const name = header[1].trim();
      const found = root.get(name);
      section = found instanceof Map ? found : new Map();
      root.set(name, section as unknown as Value);
      continue;
    }
    const pair = /^([^=:]+?)\s*[=:]\s*(.*)$/.exec(line);
    if (!pair)
      throw new ToolError("invalid_input", `Line ${i + 1} is not a setting or a section.`, {
        fix: "Write name=value, [section] or ; comment.",
        at: { line: i + 1, column: 1 },
      });
    const [, key, written] = pair;
    const [value, quoted] = unquote(written);
    const item = options.types && !quoted ? typed(value) : value;
    const before = section.get(key);
    if (before === undefined) section.set(key, item);
    else {
      losses.add("Repeated names became lists");
      section.set(key, Array.isArray(before) ? [...before, item] : [before as Value, item]);
    }
  }
  const object = (map: Map<string, unknown>): Value =>
    Object.fromEntries([...map].map(([key, value]) => [key, value instanceof Map ? object(value) : (value as Value)]));
  return object(root);
}

export function read(text: string, format: Format, options: ReadOptions, losses: Losses): Value {
  switch (format) {
    case "json": {
      const value = parseJson(text);
      if (losesPrecision(text)) losses.add("Very long numbers lose precision");
      return plain(value, losses);
    }
    case "yaml": {
      const documents = parseAllDocuments(text, { uniqueKeys: true });
      const list = Array.isArray(documents) ? documents : [];
      const error = list.flatMap((document) => document.errors)[0];
      if (error) {
        const at = error.linePos?.[0];
        throw new ToolError("invalid_input", `This is not valid YAML${at ? `. It breaks at line ${at.line}` : ""}.`, {
          fix: "Check the indentation, quotes and colons on that line.",
          at: at ? { line: at.line, column: at.col } : undefined,
          details: error.message,
        });
      }
      if (/(^|\s)#/.test(text)) losses.add("Comments are not kept");
      let values: unknown[];
      try {
        values = list.map((document) => document.toJS({ maxAliasCount: 100 }) as unknown);
      } catch (failure) {
        throw bad("The YAML aliases could not be expanded.", "Write the values out in place of the aliases.", message(failure));
      }
      if (values.length > 1) losses.add("Several documents became one list");
      return plain(values.length > 1 ? values : values[0], losses);
    }
    case "toml": {
      let value: unknown;
      try {
        // Whole numbers that JavaScript cannot hold are read in full and become text.
        value = parseToml(text, { integersAsBigInt: "asNeeded" });
      } catch (failure) {
        const at = failure as { line?: number; column?: number };
        throw new ToolError("invalid_input", `This is not valid TOML${at.line ? `. It breaks at line ${at.line}` : ""}.`, {
          fix: "Put text in quotes and give each name once.",
          at: at.line ? { line: at.line, column: at.column ?? 1 } : undefined,
          details: message(failure),
        });
      }
      if (/(^|\s)#/.test(text)) losses.add("Comments are not kept");
      return plain(value, losses);
    }
    case "csv":
      return delimited(
        text,
        text
          .split("\n", 1)[0]
          .replace(/"[^"]*"/g, "")
          .includes(",")
          ? ","
          : text.split("\n", 1)[0].includes(";")
            ? ";"
            : ",",
        options,
        losses,
      );
    case "tsv":
      return delimited(text, "\t", options, losses);
    case "xml":
      return xml(text, options, losses);
    case "ini":
      return ini(text, options, losses);
  }
}
