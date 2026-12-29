import Papa from "papaparse";
import { stringify as tomlText } from "smol-toml";
import { Document, visit } from "yaml";
import type { Format } from "./read";
import { bad, huge, isRecord, type Losses, type Value } from "./value";

type Table = { [key: string]: Value };

/** Nested objects become columns such as "size.width". */
function flatten(value: Value, path: string, into: [string, Value][], losses: Losses) {
  if (isRecord(value) && Object.keys(value).length) {
    if (path) losses.add("Nested names became dotted column names");
    for (const [key, item] of Object.entries(value)) flatten(item, path ? `${path}.${key}` : key, into, losses);
  } else if (typeof value === "object" && value !== null) {
    losses.add("Lists and empty objects in a cell are written as JSON");
    into.push([path || "value", JSON.stringify(value)]);
  } else into.push([path || "value", value]);
}

function delimited(value: Value, delimiter: string, losses: Losses): string {
  let rows: Value[];
  if (Array.isArray(value)) rows = value;
  else {
    // An object around one list, as XML always gives, is read as that list.
    let inner: Value = value;
    const names: string[] = [];
    while (isRecord(inner) && Object.keys(inner).length === 1) {
      const key: string = Object.keys(inner)[0];
      names.push(key);
      inner = inner[key];
    }
    if (Array.isArray(inner)) {
      losses.add(`Only the list “${names.join(".")}” is written, without its name`);
      rows = inner;
    } else rows = [value];
  }
  const flat = rows.map((row) => {
    const cells: [string, Value][] = [];
    flatten(row, "", cells, losses);
    return new Map(cells);
  });
  const columns = new Set<string>();
  for (const row of flat) {
    for (const name of row.keys()) columns.add(name);
    if (columns.size > 2000) throw huge();
  }
  if (!columns.size) throw bad("There are no rows to write.", "CSV needs at least one item with a name.");
  if (columns.size * flat.length > 1_000_000) throw huge();
  const data = flat.map((row) =>
    [...columns].map((name) => {
      if (!row.has(name)) {
        losses.add("Missing values are written as empty cells");
        return "";
      }
      const cell = row.get(name)!;
      if (cell === null) losses.add("null is written as an empty cell");
      else if (typeof cell !== "string") losses.add("Numbers and true or false become text");
      return cell === null ? "" : String(cell);
    }),
  );
  return Papa.unparse({ fields: [...columns], data }, { delimiter, newline: "\n" });
}

/** TOML has no null. */
function withoutNull(value: Value, losses: Losses): Value {
  if (Array.isArray(value))
    return value
      .filter((item) => {
        if (item === null) losses.add("null values were left out");
        return item !== null;
      })
      .map((item) => withoutNull(item, losses));
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, item]) => {
        if (item === null) losses.add("null values were left out");
        return item !== null;
      })
      .map(([key, item]) => [key, withoutNull(item, losses)]),
  );
}

function toToml(value: Value, losses: Losses): string {
  let table = value;
  if (Array.isArray(table)) {
    losses.add("The top list was put under the name “items”");
    table = { items: table };
  }
  if (!isRecord(table)) throw bad("TOML needs named values.", "Give the value a name, or choose JSON or YAML.");
  return tomlText(withoutNull(table, losses) as Table).trimEnd();
}

const XML_NAME = /^[\p{L}_:][\p{L}\p{N}_.:-]*$/u;
const xmlName = (name: string, losses: Losses) => {
  if (XML_NAME.test(name)) return name;
  losses.add("Names that XML does not allow were changed");
  const cleaned = name.replace(/[^\p{L}\p{N}_.-]/gu, "_");
  return XML_NAME.test(cleaned) ? cleaned : `_${cleaned}`;
};
const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "\t": "&#9;", "\n": "&#10;", "\r": "&#13;" };
function xmlText(value: Value, attribute: boolean, losses: Losses): string {
  if (value === null) return "";
  const raw = typeof value === "object" ? JSON.stringify(value) : String(value);
  const legal = raw.replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "");
  if (legal !== raw) losses.add("Control characters were removed");
  return legal.replace(attribute ? /[&<>"\t\n\r]/g : /[&<>\r]/g, (c) => ENTITIES[c]);
}

function element(name: string, value: Value, depth: number, losses: Losses): string[] {
  const pad = "  ".repeat(depth);
  const tag = xmlName(name, losses);
  if (Array.isArray(value)) {
    if (!value.length) losses.add("Empty lists were left out");
    if (value.length === 1) losses.add("A list of one reads back as a single value");
    return value.flatMap((item) => {
      if (!Array.isArray(item)) return element(name, item, depth, losses);
      losses.add("Lists inside lists became <item> tags");
      return element(name, { item }, depth, losses);
    });
  }
  if (!isRecord(value)) {
    if (value === null) losses.add("null is written as an empty tag");
    else if (typeof value !== "string") losses.add("Numbers and true or false become text");
    const text = xmlText(value, false, losses);
    return [text ? `${pad}<${tag}>${text}</${tag}>` : `${pad}<${tag}/>`];
  }
  let attributes = "";
  let text = "";
  const children: string[] = [];
  for (const [key, item] of Object.entries(value)) {
    if (key.startsWith("@") && (item === null || typeof item !== "object"))
      attributes += ` ${xmlName(key.slice(1), losses)}="${xmlText(item, true, losses)}"`;
    else if (key === "#text") text = xmlText(item, false, losses);
    else for (const line of element(key, item, depth + 1, losses)) children.push(line);
  }
  if (!children.length) return [text ? `${pad}<${tag}${attributes}>${text}</${tag}>` : `${pad}<${tag}${attributes}/>`];
  if (text) children.unshift(`${pad}  ${text}`);
  return [`${pad}<${tag}${attributes}>`, ...children, `${pad}</${tag}>`];
}

function toXml(value: Value, losses: Losses): string {
  let lines: string[];
  const keys = isRecord(value) ? Object.keys(value) : [];
  if (isRecord(value) && keys.length === 1 && !Array.isArray(value[keys[0]]) && !/^[@#]/.test(keys[0]))
    lines = element(keys[0], value[keys[0]], 0, losses);
  else {
    // XML needs exactly one element around everything.
    losses.add("A <root> element was added");
    lines = element("root", Array.isArray(value) ? { item: value } : value, 0, losses);
  }
  return ['<?xml version="1.0" encoding="UTF-8"?>', ...lines].join("\n");
}

function iniValue(value: Value, losses: Losses): string {
  if (value === null) {
    losses.add("null is written as an empty value");
    return "";
  }
  if (typeof value === "object") {
    losses.add("Lists are written as JSON text");
    return JSON.stringify(value);
  }
  const text = String(value);
  // Quotes keep spaces, comment marks, line breaks, and text that looks like another type.
  const needs = typeof value === "string" && (/^\s|\s$|[;#\n"']|^(true|false|null|-?\d+(\.\d+)?([eE][+-]?\d+)?)$/.test(text) || !text);
  return needs ? `"${text.replace(/[\\"]/g, "\\$&").replace(/\n/g, "\\n").replace(/\r/g, "")}"` : text;
}
const iniName = (name: string, losses: Losses) => {
  const cleaned = name.replace(/[=:[\]\n\r]|^[;#]/g, "_").trim() || "_";
  if (cleaned !== name) losses.add("Names that INI does not allow were changed");
  return cleaned;
};

function toIni(value: Value, losses: Losses): string {
  let top = value;
  if (Array.isArray(top) && top.every(isRecord)) {
    losses.add("List items became numbered sections");
    top = Object.fromEntries(top.map((item, i) => [String(i + 1), item]));
  }
  if (!isRecord(top)) throw bad("INI needs named values.", "Give the values names, or choose JSON or YAML.");
  const loose: string[] = [];
  const sections: string[] = [];
  const section = (path: string, table: Table) => {
    const lines: string[] = [];
    const deeper: [string, Table][] = [];
    for (const [key, item] of Object.entries(table)) {
      if (isRecord(item)) deeper.push([iniName(key, losses), item]);
      else lines.push(`${iniName(key, losses)}=${iniValue(item, losses)}`);
    }
    if (lines.length || !deeper.length) sections.push([`[${path}]`, ...lines].join("\n"));
    for (const [key, item] of deeper) {
      losses.add("Nesting is written as dotted section names");
      section(`${path}.${key}`, item);
    }
  };
  for (const [key, item] of Object.entries(top)) {
    if (isRecord(item)) section(iniName(key, losses), item);
    else loose.push(`${iniName(key, losses)}=${iniValue(item, losses)}`);
  }
  return [...(loose.length ? [loose.join("\n")] : []), ...sections].join("\n\n");
}

/** Older readers, such as PyYAML, take a bare yes or no as true or false and 22:22 as a number, so those are quoted. */
function toYaml(value: Value, indent: number) {
  const document = new Document(value, { aliasDuplicateObjects: false, compat: "yaml-1.1" });
  visit(document, {
    Scalar(_, node) {
      if (typeof node.value === "string" && /^(y|n|yes|no|on|off)$/i.test(node.value)) node.type = "QUOTE_DOUBLE";
    },
  });
  return document.toString({ indent, lineWidth: 0 }).trimEnd();
}

export function write(value: Value, format: Format, indent: number, losses: Losses): string {
  switch (format) {
    case "json":
      return JSON.stringify(value, null, indent);
    case "yaml":
      return toYaml(value, indent || 2);
    case "toml":
      return toToml(value, losses);
    case "csv":
      return delimited(value, ",", losses);
    case "tsv": {
      const text = delimited(value, "\t", losses);
      if (text.includes('"')) losses.add("Cells with tabs, quotes or line breaks are quoted");
      return text;
    }
    case "xml":
      return toXml(value, losses);
    case "ini":
      return toIni(value, losses);
  }
}
