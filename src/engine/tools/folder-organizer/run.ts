import { zipSync, type Zippable } from "fflate";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { count, textOutput } from "../../core/text";
import { plan } from "./plan";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = (inputs.files ?? []) as FileItem[];
  if (!files.length) throw new ToolError("invalid_input", "There are no files yet.", { fix: "Choose a folder." });
  if (files.length > 20_000) throw new ToolError("too_large", "This is more than 20,000 files.", { fix: "Organize one subfolder at a time." });
  const moves = plan(
    files.map((file) => ({ path: file.name, modified: Number(file.fields?.modified) || undefined })),
    String(options.by),
    Boolean(options.keep),
  );
  const facts = [count(moves.length, "file"), count(new Set(moves.map((m) => m.to.split("/")[0])).size, "folder")];
  if (options.plan) return textOutput(JSON.stringify(moves), [...facts, "Nothing has been changed"], "json");
  const size = files.reduce((sum, f) => sum + f.blob.size, 0);
  if (size > 500 * 1024 ** 2) throw new ToolError("too_large", "The sorted ZIP would be over 500 MB.", { fix: "Organize one subfolder at a time." });
  const entries: Zippable = {};
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    progress(i / files.length, "Copying");
    const changed = Number(file.fields?.modified);
    // ZIP dates only reach from 1980 to 2099.
    const mtime = changed >= Date.UTC(1981, 0) && changed < Date.UTC(2099, 0) ? changed : Date.UTC(1981, 0);
    entries[moves[i].to] = [new Uint8Array(await file.blob.arrayBuffer()), { level: 0, mtime }];
  }
  const zip = zipSync(entries) as Uint8Array<ArrayBuffer>;
  const type = "application/zip";
  return { kind: "file", file: { name: "organized.zip", blob: new Blob([zip], { type }), type }, facts: [...facts, formatBytes(zip.length)] };
};
