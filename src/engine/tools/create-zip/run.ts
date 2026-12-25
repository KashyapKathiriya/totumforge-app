import { zipSync, type Zippable } from "fflate";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { safePath, uniqueNames } from "../../core/safe-path";
import { count } from "../../core/text";

const MAX = 500 * 1024 ** 2;

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = inputs.files as FileItem[];
  if (!files?.length) throw new ToolError("invalid_input", "There are no files yet.", { fix: "Add the files to pack." });
  const size = files.reduce((sum, file) => sum + file.blob.size, 0);
  if (size > MAX || files.length > 5000)
    throw new ToolError("too_large", "This is more than 500 MB or 5,000 files.", { fix: "Make several smaller ZIP files." });

  const unique = uniqueNames();
  const level = Number(options.level) as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  const entries: Zippable = {};
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    progress(i / files.length, "Adding files");
    const path = safePath([options.folder, file.fields?.folder, file.name].filter(Boolean).join("/")) || "file";
    entries[unique(path)] = [new Uint8Array(await file.blob.arrayBuffer()), { level }];
  }
  progress(0.9, "Packing");
  const zip = zipSync(entries) as Uint8Array<ArrayBuffer>;
  const name =
    safePath(
      String(options.name)
        .replace(/[\\/]/g, "-")
        .replace(/\.zip$/i, ""),
    ) || "files";
  const type = "application/zip";
  return {
    kind: "file",
    file: { name: `${name}.zip`, blob: new Blob([zip], { type }), type },
    facts: [count(files.length, "file"), `${formatBytes(size)} to ${formatBytes(zip.length)}`],
  };
};
