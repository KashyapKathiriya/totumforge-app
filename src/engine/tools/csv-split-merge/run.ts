import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName } from "../../core/files";
import { columnIndex, padRows, parseRecords, readTableFile, uniqueNames, widthOf, writeTable } from "../../core/table";
import { byteLength, count } from "../../core/text";
import { packFiles } from "../../core/zip";

const MOST_PARTS = 500;
const MOST_BYTES = 50 * 1024 * 1024;

interface Source {
  name: string;
  header: string[] | null;
  rows: string[][];
  delimiter: string;
}

async function load(file: FileItem, hasHeader: boolean): Promise<Source> {
  const { records, delimiter } = parseRecords(await readTableFile(file));
  const rows = records.filter((row) => !(row.length === 1 && !row[0].trim()));
  if (!rows.length) throw new ToolError("invalid_input", `${file.name} is empty.`, { fix: "Remove it, or add a file with rows." });
  const full = padRows(rows, widthOf(rows));
  return { name: file.name, header: hasHeader ? full[0] : null, rows: hasHeader ? full.slice(1) : full, delimiter };
}

const extension = (delimiter: string) => (delimiter === "\t" ? "tsv" : "csv");

function toFile(name: string, header: string[] | null, rows: string[][], delimiter: string): EngineFile {
  const text = writeTable(header ? [header, ...rows] : rows, delimiter);
  return { name: `${name}.${extension(delimiter)}`, blob: new Blob([text, "\n"], { type: "text/plain" }), type: "text/plain" };
}

const tooMany = () =>
  new ToolError("too_large", `This would make over ${MOST_PARTS} files.`, { fix: "Use bigger parts, or split by another column." });

/** The groups of rows for one file, each with the text added to its name. */
function split({ name, header, rows, delimiter }: Source, options: Record<string, unknown>): [label: string, rows: string[][]][] {
  if (options.by === "column") {
    const names = header ?? rows[0].map((_, i) => String(i + 1));
    const at = columnIndex(names, String(options.column) || "1", name);
    const groups = new Map<string, string[][]>();
    for (const row of rows) {
      const value = row[at].trim();
      const group = groups.get(value);
      if (group) group.push(row);
      else groups.set(value, [row]);
      if (groups.size > MOST_PARTS) throw tooMany();
    }
    return [...groups].map(([value, group]) => [safeName(value || "blank").slice(0, 60), group]);
  }
  const parts: string[][][] = [];
  if (options.by === "size") {
    const limit = Number(options.size) * 1024;
    const base = header ? byteLength(writeTable([header], delimiter)) + 1 : 0;
    let size = base;
    let part: string[][] = [];
    for (const row of rows) {
      const bytes = byteLength(writeTable([row], delimiter)) + 1;
      if (part.length && size + bytes > limit) {
        parts.push(part);
        if (parts.length >= MOST_PARTS) throw tooMany();
        [part, size] = [[], base];
      }
      part.push(row);
      size += bytes;
    }
    if (part.length) parts.push(part);
  } else {
    const size = Number(options.rows);
    if (Math.ceil(rows.length / size) > MOST_PARTS) throw tooMany();
    for (let at = 0; at < rows.length; at += size) parts.push(rows.slice(at, at + size));
  }
  return parts.map((part, i) => [`part ${String(i + 1).padStart(String(parts.length).length, "0")}`, part]);
}

function merge(sources: Source[], options: Record<string, unknown>): { header: string[] | null; rows: string[][]; notes: string[] } {
  const source = Boolean(options.source);
  const byName = options.match === "name" && sources[0].header !== null;
  const notes: string[] = [];
  const rows: string[][] = [];
  if (!byName) {
    const width = Math.max(...sources.map((file) => widthOf(file.header ? [file.header, ...file.rows] : file.rows)));
    for (const file of sources) for (const row of padRows(file.rows, width)) rows.push(source ? [...row, file.name] : row);
    const first = sources.find((file) => file.header)?.header;
    const header = first ? padRows([first], width)[0] : null;
    if (sources.some((file) => (file.header ?? file.rows[0]).length !== width)) notes.push("Column counts differ, so short rows were padded");
    return { header: header && source ? [...header, "file"] : header, rows, notes };
  }
  // Columns are matched by heading, ignoring capitals and outer spaces. Repeated headings pair up in order.
  const header: string[] = [];
  const places = new Map<string, number>();
  const maps = sources.map((file) => {
    const seen = new Map<string, number>();
    return file.header!.map((heading) => {
      const name = heading.trim().toLowerCase();
      const nth = seen.get(name) ?? 0;
      seen.set(name, nth + 1);
      const key = `${nth}\u0000${name}`;
      let at = places.get(key);
      if (at === undefined) {
        places.set(key, (at = header.length));
        header.push(heading.trim());
      }
      return at;
    });
  });
  if (header.length > 2000) throw new ToolError("too_large", "The files have over 2,000 different headings.", { fix: "Match columns by position." });
  sources.forEach((file, i) => {
    for (const row of file.rows) {
      const next = Array<string>(header.length).fill("");
      row.forEach((cell, c) => (next[maps[i][c]] = cell));
      rows.push(source ? [...next, file.name] : next);
    }
  });
  const uneven = maps.filter((map) => map.length !== header.length).length;
  if (uneven) notes.push(`${count(uneven, "file")} lacked some columns, left blank`);
  return { header: source ? uniqueNames([...header, "file"]) : header, rows, notes };
}

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = inputs.files as FileItem[];
  if (files.reduce((sum, file) => sum + file.blob.size, 0) > MOST_BYTES)
    throw new ToolError("too_large", "These files are over 50 MB together.", { fix: "Use fewer files at a time." });
  const sources: Source[] = [];
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    progress(i / files.length / 2, `Reading ${file.name}`);
    sources.push(await load(file, Boolean(options.header)));
  }

  if (options.mode === "merge") {
    if (sources.length < 2) throw new ToolError("invalid_input", "Merging needs at least two files.", { fix: "Add another CSV file." });
    const { header, rows, notes } = merge(sources, options);
    const file = toFile("merged", header, rows, sources[0].delimiter);
    const facts = [count(sources.length, "file"), count(rows.length, "row"), formatBytes(file.blob.size), ...notes];
    return { kind: "file", file, facts };
  }

  const parts: EngineFile[] = [];
  const taken = new Set<string>();
  let over = 0;
  for (const source of sources) {
    signal.throwIfAborted();
    if (!source.rows.length)
      throw new ToolError("invalid_input", `${source.name} has headings but no rows.`, { fix: "Turn off the heading option." });
    for (const [label, rows] of split(source, options)) {
      const stem = `${safeName(baseName(source.name))} ${label}`;
      let name = stem;
      for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${stem} (${n})`;
      taken.add(name.toLowerCase());
      const part = toFile(name, source.header, rows, source.delimiter);
      if (options.by === "size" && part.blob.size > Number(options.size) * 1024) over++;
      parts.push(part);
      if (parts.length > MOST_PARTS) throw tooMany();
    }
  }
  const total = sources.reduce((sum, source) => sum + source.rows.length, 0);
  const facts = [count(total, "row"), count(parts.length, "file")];
  if (over) facts.push(`${count(over, "row")} too long for the limit, kept alone`);
  return packFiles(parts, `${safeName(baseName(sources[0].name))} split`, facts);
};
