import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { count, textOutput } from "../../core/text";
import { squarify, type Box } from "./treemap";

export interface Entry {
  path: string;
  size: number;
}
export interface FolderMap {
  /** Every file, largest first. */
  files: Entry[];
  /** For each folder path ("" is the top), the boxes of what it holds, on a 1000 by 600 field. */
  folders: Record<string, (Box & { folder: boolean })[]>;
  total: number;
  csv: string;
}

const csvCell = (text: string) => {
  // A leading sign would be run as a formula by a spreadsheet.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const run: RunTool = async (inputs) => {
  const items = (inputs.files ?? []) as FileItem[];
  if (!items.length) throw new ToolError("invalid_input", "There are no files yet.", { fix: "Choose a folder." });
  if (items.length > 100_000) throw new ToolError("too_large", "This is more than 100,000 files.", { fix: "Choose a smaller folder." });
  const files = items.map((f) => ({ path: f.name, size: f.blob.size })).sort((a, b) => b.size - a.size || a.path.localeCompare(b.path));
  // Folder path to the size of each thing directly inside it.
  const tree = new Map<string, Map<string, { size: number; folder: boolean }>>([["", new Map()]]);
  let total = 0;
  for (const { path, size } of files) {
    total += size;
    const parts = path.split("/");
    let at = "";
    parts.forEach((part, i) => {
      const folder = i < parts.length - 1;
      if (!tree.has(at)) tree.set(at, new Map());
      const inside = tree.get(at)!;
      const entry = inside.get(part) ?? { size: 0, folder };
      entry.size += size;
      entry.folder ||= folder;
      inside.set(part, entry);
      at = at ? `${at}/${part}` : part;
    });
  }
  const folders: FolderMap["folders"] = Object.create(null) as FolderMap["folders"];
  for (const [path, inside] of tree) {
    const sorted = [...inside].map(([name, e]) => ({ name, ...e })).sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));
    // Very small things are gathered, because their boxes could not be seen.
    const shown = sorted.slice(0, 150);
    const rest = sorted.slice(150);
    if (rest.length) shown.push({ name: `${rest.length} smaller items`, size: rest.reduce((s, e) => s + e.size, 0), folder: false });
    shown.sort((a, b) => b.size - a.size);
    const kinds = new Map(shown.map((e) => [e.name, e.folder]));
    folders[path] = squarify(shown, 1000, 600).map((box) => ({ ...box, folder: kinds.get(box.name)! }));
  }
  const csv = `path,bytes\n${files.map((f) => `${csvCell(f.path)},${f.size}`).join("\n")}\n`;
  const map: FolderMap = { files: files.slice(0, 200), folders, total, csv };
  return textOutput(JSON.stringify(map), [count(files.length, "file"), formatBytes(total)], "json");
};
