import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName, sniffBytes } from "../../core/files";
import { openPdf } from "../../core/pdf";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";
import { contentsOf, findAttachments } from "./find";

const MOST_BYTES = 500 * 1024 ** 2;

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const pdf = await openPdf(file, { password: String(options.password), fix: "Type its password under More options." });
  const found = findAttachments(pdf);
  if (!found.length)
    throw new ToolError("invalid_input", `${file.name} has no attachments.`, { fix: "For pictures shown on its pages, use Extract PDF images." });

  let total = 0;
  const used = new Set<string>();
  const all = found.map((attachment, i) => {
    signal.throwIfAborted();
    let bytes: Uint8Array;
    try {
      bytes = contentsOf(attachment);
    } catch (error) {
      throw new ToolError("invalid_input", `The attachment ${attachment.name} is damaged or uses an unknown packing.`, {
        fix: "Save it from a PDF reader instead.",
        details: String(error),
      });
    }
    total += bytes.length;
    if (total > MOST_BYTES) throw new ToolError("too_large", "The attachments are over 500 MB.", { fix: "Save them from a PDF reader." });
    // A name from inside a file may hold a path.
    const clean = safeName(attachment.name).replace(/^\.+/, "") || `attachment ${i + 1}`;
    let unique = clean;
    for (let n = 2; used.has(unique.toLowerCase()); n++) unique = clean.replace(/(\.[^.]*)?$/, ` ${n}$1`);
    used.add(unique.toLowerCase());
    return { name: unique, bytes, description: attachment.description };
  });

  if (options.mode === "list")
    return {
      kind: "record",
      rows: all.map((a, i) => ({ label: `${i + 1}. ${a.name}`, value: formatBytes(a.bytes.length), note: a.description || undefined })),
      facts: [count(all.length, "attachment"), formatBytes(total)],
    };

  const only = String(options.only).trim();
  const chosen = only ? all.filter((a, i) => a.name.toLowerCase() === only.toLowerCase() || String(i + 1) === only) : all;
  if (!chosen.length)
    throw new ToolError("invalid_input", `There is no attachment “${only}”.`, {
      fix: `Write a number from 1 to ${all.length}, or a full name.`,
    });
  const parts: EngineFile[] = chosen.map(({ name, bytes }) => {
    const type = sniffBytes(bytes) || "application/octet-stream";
    return { name, blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type }), type };
  });
  return packFiles(parts, `${safeName(baseName(file.name))} attachments`, [
    count(parts.length, "attachment"),
    formatBytes(chosen.reduce((sum, a) => sum + a.bytes.length, 0)),
  ]);
};
