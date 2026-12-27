import type { PDFDocument } from "@cantoo/pdf-lib";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { lockedPdf } from "../../core/pdf";
import { dropUnused, pdfBlob, pdfName } from "../../core/pdf-tools";
import { count } from "../../core/text";
import { load, loosePages, missingContent, pageCount, rebuild, salvage } from "./repair";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  if (file.blob.size > 200 * 1024 ** 2) throw new ToolError("too_large", `${file.name} is over 200 MB.`, { fix: "Use a desktop repair program." });
  const bytes = new Uint8Array(await file.blob.arrayBuffer());
  const password = String(options.password);
  const fix = "Type its password under More options.";
  const attempt = async (data: Uint8Array): Promise<PDFDocument | null> => {
    try {
      return await load(data, password);
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error);
      if (/encrypt|password/i.test(details)) throw lockedPdf(file, { password, fix }, details);
      return null;
    }
  };
  const nothing = () =>
    new ToolError("invalid_input", `Nothing could be recovered from ${file.name}.`, {
      fix: "Its pages are not in the file any more. Download or export it again.",
    });

  const notes: string[] = [];
  progress(0.1, "Reading");
  let pdf = await attempt(bytes);
  if (!pdf || !pageCount(pdf)) {
    const found = salvage(bytes);
    if (!found) throw nothing();
    pdf = await attempt(found.bytes);
    if (!pdf) throw nothing();
    notes.push(`${count(found.objects, "object")} recovered`);
    if (found.cut) notes.push("An unfinished object at the end was lost");
  }
  signal.throwIfAborted();

  let broken = false;
  if (!pageCount(pdf)) {
    const refs = loosePages(pdf);
    if (!refs.length) throw nothing();
    const rebuilt = await rebuild(pdf, refs);
    pdf = rebuilt.pdf;
    broken = true;
    notes.push("The page list was rebuilt, so the page order may differ", "Bookmarks, links and forms were lost");
    if (rebuilt.lost) notes.push(`${count(rebuilt.lost, "page")} could not be recovered`);
  }
  if (!pdf.getPageCount()) throw nothing();
  const empty = broken ? 0 : missingContent(pdf);
  if (empty) notes.push(`${count(empty, "page")} lost some or all of their content`);

  // The reader copes without the index at the end, but its absence means that the file was cut off or overwritten.
  if (!notes.length && !/startxref\s+\d/.test(new TextDecoder("latin1").decode(bytes.subarray(-65536))))
    notes.push("The index at the end was missing and was written again");

  progress(0.7, "Writing a clean copy");
  if (pdf.context.isDecrypted) notes.push("The lock was removed");
  await dropUnused(pdf);
  const blob = await pdfBlob(pdf);
  return {
    kind: "file",
    file: { name: pdfName(file.name, "repaired"), blob, type: "application/pdf" },
    facts: [
      count(pdf.getPageCount(), "page"),
      formatBytes(blob.size),
      ...(notes.length ? notes : ["No damage was found; the file was written afresh"]),
    ],
  };
};
