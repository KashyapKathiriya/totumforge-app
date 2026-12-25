import type { FileItem, RunTool } from "../../core/contract";
import { baseName, extensionFor, formatBytes, safeName, sniffFile } from "../../core/files";
import { strip } from "./strip";

const upperFirst = (words: string) => words[0].toUpperCase() + words.slice(1);

export const run: RunTool = async (inputs, options) => {
  const [file] = inputs.files as FileItem[];
  const type = await sniffFile(file.blob);
  const { parts, removed, width, height } = strip(new Uint8Array(await file.blob.arrayBuffer()), type, Boolean(options.color));
  const blob = new Blob(parts, { type });
  return {
    kind: "file",
    file: { name: `${safeName(baseName(file.name))}-clean.${extensionFor(type)}`, blob, type },
    facts: [
      `${width} × ${height}`,
      `${formatBytes(file.blob.size - blob.size)} of details`,
      removed.length ? `Removed: ${removed.join(", ")}` : "Nothing to remove",
    ].map(upperFirst),
    image: { from: { width, height }, to: { width, height } },
  };
};
