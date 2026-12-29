import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { openOffice, saveOffice, type OfficeFile } from "../../core/office-zip";
import { count } from "../../core/text";
import { mergeInto } from "./merge";

const FIX = "Add .docx files. Older .doc files must be saved as .docx first.";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = inputs.files as FileItem[];
  if (files.length < 2) throw new ToolError("invalid_input", "Merging needs two files or more.", { fix: "Add another .docx file." });
  const opened: OfficeFile[] = [];
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    progress(i / files.length, file.name);
    const office = await openOffice(file, FIX);
    if (office.kind !== "word") throw new ToolError("unsupported_format", `${file.name} is not a Word document.`, { fix: FIX, file: i });
    opened.push(office);
  }
  const [base, ...others] = opened;
  const { dropped } = mergeInto(base, others, Boolean(options.breaks));
  const type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const blob = new Blob([saveOffice(base)], { type });
  const facts = [count(files.length, "file"), formatBytes(blob.size)];
  if (dropped) facts.push(`${count(dropped, "note or comment", "notes or comments")} left out`);
  return { kind: "file", file: { name: "merged.docx", blob, type }, facts };
};
