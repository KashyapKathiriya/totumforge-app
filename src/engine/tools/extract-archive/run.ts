import { LIMITS, openArchive, tooBig, type ArchiveEntry } from "../../core/archive";
import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName } from "../../core/files";
import { safePath, uniqueNames } from "../../core/safe-path";
import { count, textOutput } from "../../core/text";
import { packFiles } from "../../core/zip";

/** "*.txt, docs/**" as tests. A pattern without a slash matches the file name in any folder. */
function matcher(patterns: string): (path: string) => boolean {
  const tests = patterns
    .split(/[,\n]+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 50)
    .map((pattern) => {
      // Many wildcards in one pattern can take very long to fail.
      if (pattern.split("*").length > 6)
        throw new ToolError("invalid_input", "A pattern has too many * signs.", { fix: "Use up to five in one pattern." });
      const source = pattern
        .slice(0, 200)
        .replace(/\*{2,}/g, "\0")
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*+/g, "[^/]*")
        .replace(/\?/g, "[^/]")
        .replace(/\0\/?/g, ".*");
      const test = new RegExp(`^${source}$`, "i");
      return (path: string) => test.test(pattern.includes("/") ? path : path.split("/").pop()!);
    });
  return tests.length ? (path) => tests.some((test) => test(path)) : () => true;
}

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const archive = await openArchive(file.blob, file.name);
  const wanted = matcher(String(options.only));
  let renamed = 0;
  let skipped = 0;
  const chosen: { entry: ArchiveEntry; path: string }[] = [];
  const unique = uniqueNames();
  for (const entry of archive.entries) {
    if (entry.kind === "folder") continue;
    const path = safePath(entry.path);
    if (entry.kind === "other" || !path) {
      skipped++;
      continue;
    }
    if (!wanted(path)) continue;
    if (path !== entry.path) renamed++;
    chosen.push({ entry, path: unique(path) });
  }
  const total = chosen.reduce((sum, { entry }) => sum + entry.size, 0);
  const facts = [archive.format, count(chosen.length, "file"), formatBytes(total)];
  if (renamed) facts.push(`${count(renamed, "unsafe name")} fixed`);
  if (skipped) facts.push(`${count(skipped, "link")} or special entries skipped`);
  if (!chosen.length) throw new ToolError("invalid_input", "No files match.", { fix: "Clear the pattern, or list the archive to see the names." });

  if (options.action === "list")
    return textOutput(chosen.map(({ entry, path }) => `${formatBytes(entry.size).padStart(9)}  ${path}`).join("\n"), facts);

  if (total > LIMITS.total) throw tooBig("The files unpack to more than 500 MB.");
  if (total > LIMITS.ratioFrom && total > file.blob.size * LIMITS.ratio)
    throw tooBig("This unpacks to over 200 times its size, which is how a decompression bomb looks.");
  const out: EngineFile[] = [];
  for (const [i, { entry, path }] of chosen.entries()) {
    signal.throwIfAborted();
    progress(i / chosen.length, "Unpacking");
    out.push({ name: chosen.length === 1 ? path.split("/").pop()! : path, blob: new Blob([await entry.read()]) });
  }
  return packFiles(out, `${safeName(baseName(file.name))} files`, facts);
};
