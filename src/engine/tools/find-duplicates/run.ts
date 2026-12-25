import { createSHA256 } from "hash-wasm";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { count, textOutput } from "../../core/text";

export interface Group {
  size: number;
  hash: string;
  paths: string[];
}

export const run: RunTool = async (inputs, _options, { signal, progress }) => {
  const files = (inputs.files ?? []) as FileItem[];
  if (files.length < 2) throw new ToolError("invalid_input", "Add at least two files.", { fix: "Choose a folder or several files." });
  if (files.length > 20_000) throw new ToolError("too_large", "This is more than 20,000 files.", { fix: "Check one subfolder at a time." });
  // Only files of the same size can be the same, so most are never read.
  const sizes = new Map<number, FileItem[]>();
  for (const file of files) {
    const list = sizes.get(file.blob.size);
    if (list) list.push(file);
    else sizes.set(file.blob.size, [file]);
  }
  const candidates = [...sizes.values()].filter((list) => list.length > 1);
  const bytes = candidates.flat().reduce((sum, file) => sum + file.blob.size, 0);
  if (bytes > 4 * 1024 ** 3) throw new ToolError("too_large", "More than 4 GB would have to be read.", { fix: "Check one subfolder at a time." });
  const hasher = await createSHA256();
  const groups: Group[] = [];
  let done = 0;
  for (const list of candidates) {
    const byHash = new Map<string, string[]>();
    for (const file of list) {
      hasher.init();
      for (let at = 0; at < file.blob.size; at += 8 * 1024 ** 2) {
        signal.throwIfAborted();
        const piece = new Uint8Array(await file.blob.slice(at, at + 8 * 1024 ** 2).arrayBuffer());
        hasher.update(piece);
        done += piece.length;
        progress(Math.min(0.99, done / (bytes || 1)), "Comparing content");
      }
      const hash = hasher.digest("hex");
      byHash.set(hash, [...(byHash.get(hash) ?? []), file.name]);
    }
    for (const [hash, paths] of byHash) if (paths.length > 1) groups.push({ size: list[0].blob.size, hash, paths: paths.sort() });
  }
  const wasted = (group: Group) => group.size * (group.paths.length - 1);
  groups.sort((a, b) => wasted(b) - wasted(a) || a.paths[0].localeCompare(b.paths[0]));
  const extra = groups.reduce((sum, group) => sum + group.paths.length - 1, 0);
  const facts = groups.length
    ? [
        count(groups.length, "group"),
        count(extra, "extra copy", "extra copies"),
        `${formatBytes(groups.reduce((s, g) => s + wasted(g), 0))} in copies`,
      ]
    : ["No two files are the same", count(files.length, "file")];
  return textOutput(JSON.stringify(groups), facts, "json");
};
