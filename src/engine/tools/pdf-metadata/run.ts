import { PDFDict, PDFName, PDFStream, type PDFDocument } from "@cantoo/pdf-lib";
import { ToolError, type FileItem, type RecordRow, type RunTool } from "../../core/contract";
import { openPdf } from "../../core/pdf";
import { dropUnused, pdfName, pdfResult } from "../../core/pdf-tools";
import { count } from "../../core/text";

const name = (value: string) => PDFName.of(value);
const FIELDS = ["title", "author", "subject", "keywords"] as const;

function infoRows(pdf: PDFDocument): RecordRow[] {
  const read = (get: () => string | Date | undefined) => {
    try {
      const value = get();
      return value instanceof Date ? value.toISOString().replace("T", " ").replace(".000Z", " UTC") : (value ?? "");
    } catch {
      return "(unreadable)";
    }
  };
  const all: [string, string][] = [
    ["Title", read(() => pdf.getTitle())],
    ["Author", read(() => pdf.getAuthor())],
    ["Subject", read(() => pdf.getSubject())],
    ["Keywords", read(() => pdf.getKeywords())],
    ["Created with", read(() => pdf.getCreator())],
    ["PDF producer", read(() => pdf.getProducer())],
    ["Created", read(() => pdf.getCreationDate())],
    ["Changed", read(() => pdf.getModificationDate())],
  ];
  const rows: RecordRow[] = all.map(([label, value]) => ({ label, value: value || "(none)" }));
  rows.push({ label: "XMP metadata", value: pdf.catalog.lookup(name("Metadata")) instanceof PDFStream ? "present" : "(none)" });
  return rows;
}

/** Removes the document information, XMP records, page previews and private editor data. */
function strip(pdf: PDFDocument) {
  delete pdf.context.trailerInfo.Info;
  for (const [, object] of pdf.context.enumerateIndirectObjects()) {
    const dict = object instanceof PDFDict ? object : object instanceof PDFStream ? object.dict : undefined;
    for (const key of ["Metadata", "PieceInfo", "Thumb", "LastModified"]) dict?.delete(name(key));
  }
}

export const run: RunTool = async (inputs, options) => {
  const [file] = inputs.files as FileItem[];
  const password = String(options.password);
  const pdf = await openPdf(file, { password, fix: "Type its password under More options." });
  const mode = String(options.mode);
  if (mode === "view") return { kind: "record", rows: infoRows(pdf), facts: [count(pdf.getPageCount(), "page")] };

  const given = FIELDS.map((field) => [field, String(options[field]).trim()] as const).filter(([, value]) => value);
  if (mode === "edit") {
    if (!given.length)
      throw new ToolError("invalid_input", "There is nothing to change yet.", { fix: "Fill in a title, author, subject or keywords." });
    // XMP records would still show the old values, and many readers prefer them.
    pdf.catalog.delete(name("Metadata"));
    for (const [field, raw] of given) {
      const value = raw === "-" ? "" : raw;
      if (field === "title") pdf.setTitle(value);
      else if (field === "author") pdf.setAuthor(value);
      else if (field === "subject") pdf.setSubject(value);
      else pdf.setKeywords(value ? value.split(",").map((word) => word.trim()) : []);
    }
    await dropUnused(pdf);
    return pdfResult(pdf, pdfName(file.name, "edited"), [`${count(given.length, "field")} changed`]);
  }
  strip(pdf);
  await dropUnused(pdf);
  return pdfResult(pdf, pdfName(file.name, "clean"), ["Document information removed", "Comments, attachments and picture data are kept"]);
};
