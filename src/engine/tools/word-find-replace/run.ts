import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { editParagraphs, type Match } from "../../core/office-text";
import { openOffice, saveOffice } from "../../core/office-zip";
import { count } from "../../core/text";

export const run: RunTool = async (inputs, options) => {
  const [file] = inputs.files as FileItem[];
  const find = String(options.find);
  if (!find) throw new ToolError("invalid_input", "There is nothing to find yet.", { fix: "Type the words to find." });
  const office = await openOffice(file, "Add a .docx, .pptx, .xlsx or .odt file.");
  const literal = find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const source = options.whole ? `(?<![\\p{L}\\p{N}_])${literal}(?![\\p{L}\\p{N}_])` : literal;
  const pattern = new RegExp(source, options.case ? "gu" : "giu");
  const replacement = String(options.replace);
  const changed = editParagraphs(office, (text) =>
    [...text.matchAll(pattern)].map((match): Match => ({ from: match.index, to: match.index + match[0].length, with: replacement })),
  );
  if (!changed)
    throw new ToolError("invalid_input", `“${find}” is not in ${file.name}.`, { fix: "Check the spelling, or turn off the matching switches." });
  const blob = new Blob([saveOffice(office)], { type: "application/zip" });
  return { kind: "file", file: { name: file.name, blob, type: "application/zip" }, facts: [count(changed, "change"), formatBytes(blob.size)] };
};
