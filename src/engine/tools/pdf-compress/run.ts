import { PDFDict, PDFName, PDFRawStream } from "@cantoo/pdf-lib";
import { type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { openPdf } from "../../core/pdf";
import { dropUnused, pdfBlob, pdfName } from "../../core/pdf-tools";
import { count } from "../../core/text";
import { shrinkImages } from "./images";
import { sharpestFit, STEPS } from "./target";

const name = (value: string) => PDFName.of(value);

interface Settings {
  password: string;
  /** Left out when pictures stay as they are. */
  pictures?: { dpi: number; quality: number };
}

/** One compressed copy, made from the file as it was. */
async function build(file: FileItem, { password, pictures }: Settings, signal: AbortSignal, step: (fraction: number) => void) {
  const pdf = await openPdf(file, { password, fix: "Type its password under More options." });
  let shrunk = { changed: 0, total: 0 };
  if (pictures)
    shrunk = await shrinkImages(pdf, pictures.dpi, pictures.quality, (fraction) => {
      signal.throwIfAborted();
      step(fraction);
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
  const blob = await pdfBlob(pdf);
  return { blob, size: blob.size, pictures: shrunk };
}

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const password = String(options.password);
  const canDraw = typeof OffscreenCanvas === "function" && typeof createImageBitmap === "function";
  const bySize = options.by === "size";
  const target = Number(options.target) * 1024;
  const before = file.blob.size;

  let tries = 0;
  const attempt = (pictures?: Settings["pictures"]) => {
    // Aiming for a size takes a few tries, and each one fills part of what is left.
    const from = bySize ? 1 - 0.6 ** tries++ : 0;
    const share = bySize ? (1 - from) * 0.4 : 0.9;
    return build(file, { password, pictures }, signal, (fraction) => progress(from + fraction * share, "Shrinking pictures"));
  };

  let made: Awaited<ReturnType<typeof build>>;
  let fits = true;
  if (!bySize) made = await attempt(options.images && canDraw ? { dpi: Number(options.dpi), quality: Number(options.quality) } : undefined);
  else {
    // Packing alone loses nothing, so it is tried before any picture is touched.
    made = await attempt();
    if (made.size > target && canDraw) {
      const found = await sharpestFit(STEPS.length, (step) => attempt({ dpi: STEPS[step][0], quality: STEPS[step][1] }), target);
      if (found.result.size < made.size) made = found.result;
    }
    fits = Math.min(made.size, before) <= target;
  }
  progress(0.95, "Saving");

  const { blob, pictures } = made;
  const smaller = blob.size < before;
  const facts = smaller
    ? [`${formatBytes(before)} → ${formatBytes(blob.size)}`, `${Math.round((1 - blob.size / before) * 100)}% smaller`]
    : [`Already small: ${formatBytes(before)}`, password ? "Your file is kept, still locked" : "Your file is kept as it was"];
  if (!fits) facts.unshift(`Could not get under ${options.target} KB. This is the smallest it gets without losing text`);
  if (pictures.total) facts.push(`${pictures.changed} of ${count(pictures.total, "picture")} shrunk`);
  if ((bySize || options.images) && !canDraw) facts.push("Pictures untouched: this browser cannot redraw them");
  return {
    kind: "file",
    file: smaller
      ? { name: pdfName(file.name, "compressed"), blob, type: "application/pdf" }
      : { name: file.name, blob: file.blob, type: "application/pdf" },
    facts,
  };
};
