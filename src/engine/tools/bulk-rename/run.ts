import ExifReader from "exifreader";
import { zipSync, type Zippable } from "fflate";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { uniqueNames } from "../../core/safe-path";
import { count } from "../../core/text";
import { newNames } from "./plan";

const MAX = 500 * 1024 ** 2;

async function takenOn(file: FileItem): Promise<string | undefined> {
  try {
    const tags = await ExifReader.load(await file.blob.slice(0, 1024 ** 2).arrayBuffer());
    const found = /^(\d{4}):(\d\d):(\d\d)/.exec(tags.DateTimeOriginal?.description ?? "");
    return found ? `${found[1]}-${found[2]}-${found[3]}` : undefined;
  } catch {
    return undefined;
  }
}

const csv = (text: string) => {
  // A leading =, +, - or @ would be a formula in a spreadsheet.
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

export const run: RunTool = async (inputs, options, { signal }) => {
  const files = inputs.files as FileItem[];
  if (!files?.length) throw new ToolError("invalid_input", "There are no files yet.", { fix: "Add the files to rename." });
  if (files.reduce((sum, file) => sum + file.blob.size, 0) > MAX || files.length > 2000)
    throw new ToolError("too_large", "This is more than 500 MB or 2,000 files.", { fix: "Rename them in smaller groups." });

  const wantsTaken = String(options.pattern).includes("{taken}");
  const sources = [];
  for (const file of files) {
    signal.throwIfAborted();
    sources.push({ name: file.name, taken: wantsTaken ? await takenOn(file) : undefined });
  }
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const names = newNames(sources, options, today);

  const entries: Zippable = {};
  for (const [i, file] of files.entries()) entries[names[i]] = [new Uint8Array(await file.blob.arrayBuffer()), { level: 0 }];
  if (options.list) {
    const rows = files.map((file, i) => `${csv(names[i])},${csv(file.name)}`);
    const unique = uniqueNames();
    names.forEach(unique);
    entries[unique("rename-list.csv")] = new TextEncoder().encode(`new name,old name\r\n${rows.join("\r\n")}\r\n`);
  }
  const type = "application/zip";
  const changed = names.filter((name, i) => name !== files[i].name).length;
  const shown = files.slice(0, 3).map((file, i) => `${file.name} → ${names[i]}`);
  return {
    kind: "file",
    file: { name: "renamed.zip", blob: new Blob([zipSync(entries) as Uint8Array<ArrayBuffer>], { type }), type },
    facts: [`${count(changed, "name")} changed`, ...shown],
  };
};
