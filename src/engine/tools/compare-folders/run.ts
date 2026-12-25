import { createSHA256 } from "hash-wasm";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

export interface Compared {
  added: string[];
  removed: string[];
  changed: string[];
  /** Same content under a new path. */
  moved: [string, string][];
  same: number;
}

/**
 * Takes the files of both folders in one list; the option says how many belong to the first.
 * Paths are relative to each chosen folder.
 */
export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = (inputs.files ?? []) as FileItem[];
  const split = Number(options.split);
  if (split < 1 || split >= files.length)
    throw new ToolError("invalid_input", "Both folders need at least one file.", { fix: "Choose two folders." });
  if (files.length > 20_000) throw new ToolError("too_large", "This is more than 20,000 files.", { fix: "Compare one subfolder at a time." });
  const total = files.reduce((sum, f) => sum + f.blob.size, 0);
  if (total > 6 * 1024 ** 3) throw new ToolError("too_large", "The folders hold more than 6 GB.", { fix: "Compare one subfolder at a time." });
  const hasher = await createSHA256();
  let done = 0;
  const hash = async (blob: Blob) => {
    hasher.init();
    for (let at = 0; at < blob.size; at += 8 * 1024 ** 2) {
      signal.throwIfAborted();
      const piece = new Uint8Array(await blob.slice(at, at + 8 * 1024 ** 2).arrayBuffer());
      hasher.update(piece);
      done += piece.length;
      progress(Math.min(0.99, done / (total || 1)), "Comparing content");
    }
    return hasher.digest("hex");
  };
  const read = async (list: FileItem[]) => {
    const found = new Map<string, string>();
    for (const file of list) found.set(file.name, await hash(file.blob));
    return found;
  };
  const before = await read(files.slice(0, split));
  const after = await read(files.slice(split));

  const result: Compared = { added: [], removed: [], changed: [], moved: [], same: 0 };
  for (const [path, value] of before)
    if (!after.has(path)) result.removed.push(path);
    else if (after.get(path) === value) result.same++;
    else result.changed.push(path);
  const gone = new Map<string, string[]>();
  for (const path of result.removed) gone.set(before.get(path)!, [...(gone.get(before.get(path)!) ?? []), path]);
  const moved = new Set<string>();
  for (const [path, value] of after) {
    if (before.has(path)) continue;
    const from = gone.get(value)?.shift();
    if (from === undefined) result.added.push(path);
    else {
      result.moved.push([from, path]);
      moved.add(from);
    }
  }
  result.removed = result.removed.filter((path) => !moved.has(path));
  for (const list of [result.added, result.removed, result.changed]) list.sort();
  const different = result.added.length + result.removed.length + result.changed.length + result.moved.length;
  const facts = different
    ? [
        `${result.added.length} added`,
        `${result.removed.length} removed`,
        `${result.changed.length} changed`,
        `${result.moved.length} moved`,
        `${result.same} the same`,
      ]
    : ["The folders are the same", count(result.same, "file")];
  return textOutput(JSON.stringify(result), facts, "json");
};
