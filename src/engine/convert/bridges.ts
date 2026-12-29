/** From one hub's shape to another's. */
import { ToolError, type EngineFile } from "../core/contract";
import type { Value } from "../core/data/value";
import type { Block, Span } from "../core/html-blocks";
import type { Value as Cell } from "../core/xlsx-value";
import type { Format, Hub } from "./formats";
import type { Feature, Hubs, Settings, Sheet } from "./hubs";
import { asText, typed } from "./io/table";

interface About {
  file: EngineFile;
  from: Format;
  to: Format;
  settings: Settings;
}

const isRecord = (value: Value): value is { [key: string]: Value } => typeof value === "object" && value !== null && !Array.isArray(value);

/** Rows of objects, with the first row naming them. */
function toRecords(sheet: Sheet): Value[] {
  const [header = [], ...rows] = sheet.rows;
  const width = sheet.rows.reduce((most, row) => Math.max(most, row.length), 0);
  const taken = new Set<string>();
  const names = Array.from({ length: width }, (_, i) => {
    const base = asText(header[i] ?? null).trim() || `column_${i + 1}`;
    let name = base;
    for (let n = 2; taken.has(name); n++) name = `${base}_${n}`;
    taken.add(name);
    return name;
  });
  return rows
    .filter((row) => row.some((value) => value !== null))
    .map((row) => Object.fromEntries(names.map((name, i) => [name, typeof row[i] === "object" && row[i] ? asText(row[i]) : ((row[i] as Value) ?? null)])));
}

/** Nested values become columns such as "address.city". */
function flatten(value: Value, path: string, out: Map<string, Cell>, depth = 0) {
  if (isRecord(value) && depth < 8) for (const [key, one] of Object.entries(value)) flatten(one, path ? `${path}.${key}` : key, out, depth + 1);
  else out.set(path || "value", value === null ? null : typeof value === "object" ? JSON.stringify(value) : value);
}

/** The list inside the data: the data itself, or the only list one or two levels down, as in {"users": [...]}. */
function listIn(value: Value, depth = 0): Value[] {
  if (Array.isArray(value)) return value;
  if (isRecord(value) && depth < 3) {
    const values = Object.values(value);
    if (values.length === 1) return listIn(values[0], depth + 1);
    const lists = values.filter(Array.isArray);
    if (lists.length === 1 && lists[0].some(isRecord)) return lists[0] as Value[];
  }
  return [value];
}

function toSheet(value: Value): Sheet {
  const rows = listIn(value).map((item) => {
    const out = new Map<string, Cell>();
    flatten(item, "", out);
    return out;
  });
  const names = [...new Set(rows.flatMap((row) => [...row.keys()]))];
  if (rows.length * names.length > 1_000_000) throw new ToolError("too_large", "This data would make over a million cells.", { fix: "Convert a smaller part of it." });
  return { name: "Sheet1", rows: [names, ...rows.map((row) => names.map((name) => row.get(name) ?? null))] };
}

function tablesIn(blocks: Block[], file: EngineFile): Sheet[] {
  const sheets = blocks
    .filter((block) => block.type === "table")
    .map((block, i) => ({
      name: `Table ${i + 1}`,
      rows: block.rows.map((row) => row.map((spans) => typed(spans.map((span) => span.text).join("").trim()))),
    }));
  if (!sheets.length) throw new ToolError("invalid_input", `${file.name} has no tables.`, { fix: "Add a document with a table in it." });
  return sheets;
}

function toBlocks(sheets: Sheet[]): Block[] {
  return sheets.flatMap((sheet): Block[] => {
    const width = sheet.rows.reduce((most, row) => Math.max(most, row.length), 0);
    if (!width) return [];
    const rows: Span[][][] = sheet.rows.map((row) => Array.from({ length: width }, (_, i) => [{ text: asText(row[i] ?? null) }]));
    const table: Block = { type: "table", rows, header: true };
    return sheets.length > 1 ? [{ type: "heading", level: 2, spans: [{ text: sheet.name }] }, table] : [table];
  });
}

const stamp = (seconds: number) => {
  const total = Math.round(seconds * 1000);
  const pad = (n: number, width = 2) => String(n).padStart(width, "0");
  return `${pad(Math.floor(total / 3_600_000))}:${pad(Math.floor(total / 60_000) % 60)}:${pad(Math.floor(total / 1000) % 60)}.${pad(total % 1000, 3)}`;
};

function placesToSheet(features: Feature[]): Sheet {
  const names = [...new Set(features.flatMap((feature) => Object.keys(feature.properties)))].filter((name) => !["latitude", "longitude", "type"].includes(name));
  const rows = features.map((feature): Cell[] => {
    // A line or an area is shown by where it starts.
    const [longitude, latitude] = feature.path[0];
    return [...names.map((name) => feature.properties[name] ?? null), feature.kind, latitude, longitude];
  });
  return { name: "Places", rows: [[...names, "type", "latitude", "longitude"], ...rows] };
}

function sheetToPlaces(sheets: Sheet[], file: EngineFile): Feature[] {
  const [header = [], ...rows] = sheets[0]?.rows ?? [];
  const names = header.map((value) => asText(value).trim());
  const find = (...wanted: string[]) => names.findIndex((name) => wanted.includes(name.toLowerCase()));
  const lat = find("latitude", "lat");
  const lon = find("longitude", "lon", "lng", "long");
  if (lat < 0 || lon < 0) throw new ToolError("invalid_input", `${file.name} has no latitude and longitude columns.`, { fix: "Name two columns latitude and longitude." });
  return rows
    .filter((row) => row.some((value) => value !== null))
    .map((row, i): Feature => {
      const at: [number, number] = [Number(row[lon] ?? NaN), Number(row[lat] ?? NaN)];
      if (!(Math.abs(at[0]) <= 180 && Math.abs(at[1]) <= 90))
        throw new ToolError("invalid_input", `Row ${i + 2} has no usable place.`, { fix: "Latitude runs from -90 to 90, longitude from -180 to 180." });
      const properties = Object.fromEntries(names.flatMap((name, c) => (c === lat || c === lon || !name || row[c] == null ? [] : [[name, asText(row[c])]])));
      return { kind: "point", path: [at], properties };
    });
}

export function cross(content: Hubs[keyof Hubs], read: Hub, write: Hub, { file }: About): Hubs[keyof Hubs] {
  if (read === "document" && write === "table") return tablesIn(content as Block[], file);
  if (read === "table" && write === "document") return toBlocks(content as Sheet[]);
  if (read === "table" && write === "data") {
    const sheets = content as Sheet[];
    return sheets.length === 1 ? toRecords(sheets[0]) : Object.fromEntries(sheets.map((sheet) => [sheet.name, toRecords(sheet)]));
  }
  if (read === "data" && write === "table") return [toSheet(content as Value)];
  if (read === "cues" && write === "table") return [{ name: "Cues", rows: [["start", "end", "text"], ...(content as Hubs["cues"]).map((cue) => [stamp(cue.start), stamp(cue.end), cue.text])] }];
  if (read === "geo" && write === "table") return [placesToSheet(content as Feature[])];
  if (read === "table" && write === "geo") return sheetToPlaces(content as Sheet[], file);
  throw new ToolError("internal", `There is no way from ${read} to ${write}.`);
}
