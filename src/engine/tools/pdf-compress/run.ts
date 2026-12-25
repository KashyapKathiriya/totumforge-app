import { PDFDict, PDFName, PDFRawStream } from "@cantoo/pdf-lib";
import { type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { openPdf } from "../../core/pdf";
import { dropUnused, pdfBlob, pdfName } from "../../core/pdf-tools";
import { count } from "../../core/text";
import { shrinkImages } from "./images";

const name = (value: string) => PDFName.of(value);

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const password = String(options.password);
  const pdf = await openPdf(file, { password, fix: "Type its password under More options." });

  let pictures = { changed: 0, total: 0 };
  const canDraw = typeof OffscreenCanvas === "function" && typeof createImageBitmap === "function";
  if (options.images && canDraw)
    pictures = await shrinkImages(pdf, Number(options.dpi), Number(options.quality), (fraction) => {
      signal.throwIfAborted();
      progress(fraction * 0.9, "Shrinking pictures");
    });

  for (const [ref, object] of pdf.context.enumerateIndirectObjects()) {
    const dict = object instanceof PDFDict ? object : object instanceof PDFRawStream ? object.dict : undefined;
    // Page previews and private editor data are never needed to show the document.
    dict?.delete(name("Thumb"));
    dict?.delete(name("PieceInfo"));
    // Streams saved without packing are packed, which loses nothing.
    if (object instanceof PDFRawStream && !object.dict.has(name("Filter")) && object.dict.get(name("Type")) !== name("Metadata")) {
      const packed = pdf.context.flateStream(object.contents);
      if (packed.getContents().length + 30 < object.contents.length) {
        for (const [key, value] of object.dict.entries()) if (key !== name("Length")) packed.dict.set(key, value);
        pdf.context.assign(ref, packed);
      }
    }
  }
  await dropUnused(pdf);
  signal.throwIfAborted();
  progress(0.95, "Saving");
  const blob = await pdfBlob(pdf);
  const before = file.blob.size;
  const smaller = blob.size < before;
  const facts = smaller
    ? [`${formatBytes(before)} → ${formatBytes(blob.size)}`, `${Math.round((1 - blob.size / before) * 100)}% smaller`]
    : [`Already small: ${formatBytes(before)}`, password ? "Your file is kept, still locked" : "Your file is kept as it was"];
  if (pictures.total) facts.push(`${pictures.changed} of ${count(pictures.total, "picture")} shrunk`);
  if (options.images && !canDraw) facts.push("Pictures untouched: this browser cannot redraw them");
  return {
    kind: "file",
    file: smaller
      ? { name: pdfName(file.name, "compressed"), blob, type: "application/pdf" }
      : { name: file.name, blob: file.blob, type: "application/pdf" },
    facts,
  };
};
