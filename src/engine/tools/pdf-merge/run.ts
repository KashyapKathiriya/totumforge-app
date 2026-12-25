import { PDFDocument, PDFHexString, PDFName, type PDFRef } from "@cantoo/pdf-lib";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName } from "../../core/files";
import { openPdf } from "../../core/pdf";
import { parsePages } from "../../core/ranges";
import { count } from "../../core/text";

/** Writes a flat outline: one bookmark per source file. */
function addBookmarks(pdf: PDFDocument, marks: { title: string; page: PDFRef }[]) {
  const outline = pdf.context.nextRef();
  const refs = marks.map(() => pdf.context.nextRef());
  marks.forEach(({ title, page }, i) => {
    const item = pdf.context.obj({
      Title: PDFHexString.fromText(title),
      Parent: outline,
      Dest: [page, PDFName.of("Fit")],
      ...(i > 0 ? { Prev: refs[i - 1] } : {}),
      ...(i < marks.length - 1 ? { Next: refs[i + 1] } : {}),
    });
    pdf.context.assign(refs[i], item);
  });
  pdf.context.assign(outline, pdf.context.obj({ Type: "Outlines", First: refs[0], Last: refs[refs.length - 1], Count: marks.length }));
  pdf.catalog.set(PDFName.of("Outlines"), outline);
}

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = inputs.files as FileItem[];
  if (files.length < 2) throw new ToolError("invalid_input", "Merging needs at least two PDF files.", { fix: "Add another file." });

  const merged = await PDFDocument.create();
  const marks: { title: string; page: PDFRef }[] = [];
  for (const [index, file] of files.entries()) {
    signal.throwIfAborted();
    progress(index / files.length, `Adding ${file.name}`);
    const source = await openPdf(file, { password: file.fields?.password, file: index, fix: "Type its password in the list, then merge again." });
    const pages = await merged.copyPages(source, parsePages(file.fields?.pages ?? "", source.getPageCount(), file.name, index));
    for (const page of pages) merged.addPage(page);
    if (pages.length) marks.push({ title: baseName(file.name), page: pages[0].ref });
  }
  if (options.bookmarks && marks.length) addBookmarks(merged, marks);

  signal.throwIfAborted();
  progress(0.95, "Saving");
  const bytes = await merged.save();
  const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
  const name = safeName(String(options.name).replace(/\.pdf$/i, "") || "merged");
  return {
    kind: "file",
    file: { name: `${name}.pdf`, blob, type: "application/pdf" },
    facts: [count(files.length, "file"), count(merged.getPageCount(), "page"), formatBytes(blob.size)],
  };
};
