import type { FileItem, RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { openOffice, saveOffice } from "../../core/office-zip";
import { clean } from "./clean";

export const run: RunTool = async (inputs, options) => {
  const [file] = inputs.files as FileItem[];
  const office = await openOffice(file, "Add a .docx, .pptx, .xlsx or .odt file.");
  const removed = clean(office, Boolean(options.comments), Boolean(options.changes));
  const blob = new Blob([saveOffice(office)], { type: "application/zip" });
  return {
    kind: "file",
    file: { name: file.name, blob, type: "application/zip" },
    facts: [removed.length ? `Cleared: ${removed.join(", ").toLowerCase()}` : "Nothing to clear was found", formatBytes(blob.size)],
  };
};
