/** Pictures, including the pages of a PDF. */
import { PDFDocument } from "@cantoo/pdf-lib";
import { ToolError, type EngineFile } from "../../core/contract";
import { baseName, safeName } from "../../core/files";
import { decodeGif, encodeGif } from "../../core/gif";
import { writeIco } from "../../core/ico";
import { encodeImage, makeCanvas, MAX_PIXELS, openImage } from "../../core/image";
import { checkPdf, damagedPdf, lockedPdf } from "../../core/pdf";
import { openForDrawing } from "../../core/pdf-draw";
import { pdfBlob } from "../../core/pdf-tools";
import { writeBmp, writeTiff } from "../../core/bitmap-write";
import type { Picture, Settings } from "../hubs";

const MOST_PAGES = 200;

async function readPages(file: EngineFile, settings: Settings): Promise<Picture[]> {
  await checkPdf(file);
  const task = openForDrawing(await file.blob.arrayBuffer(), settings.password);
  try {
    const pdf = await task.promise.catch((error: Error) => {
      throw error.name === "PasswordException"
        ? lockedPdf(file, { password: settings.password, fix: "Type its password under More options." })
        : damagedPdf(file, undefined, error.message);
    });
    if (pdf.numPages > MOST_PAGES) throw new ToolError("too_large", `${file.name} has over ${MOST_PAGES} pages.`, { fix: "Split it first, then convert the parts." });
    const digits = String(pdf.numPages).length;
    const pictures: Picture[] = [];
    let pixels = 0;
    for (let number = 1; number <= pdf.numPages; number++) {
      settings.signal.throwIfAborted();
      settings.progress((number - 1) / pdf.numPages, `Page ${number} of ${pdf.numPages}`);
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: settings.dpi / 72 });
      const [width, height] = [Math.max(1, Math.round(viewport.width)), Math.max(1, Math.round(viewport.height))];
      // Every page stays in memory until it is saved, so the total is limited too.
      if ((pixels += width * height) > 4 * MAX_PIXELS) throw new ToolError("too_large", "The pages are too large together.", { fix: "Choose a lower sharpness, or split the PDF." });
      const [canvas, context] = makeCanvas(width, height, `Page ${number}`);
      context.fillStyle = "#fff";
      context.fillRect(0, 0, width, height);
      await page.render({ canvas: canvas as unknown as HTMLCanvasElement, canvasContext: context as unknown as CanvasRenderingContext2D, viewport }).promise;
      const name = safeName(baseName(file.name));
      pictures.push({ name: pdf.numPages > 1 ? `${name} ${String(number).padStart(digits, "0")}` : name, canvas });
      page.cleanup();
    }
    return pictures;
  } finally {
    await task.destroy();
  }
}

const draw = (width: number, height: number, name: string, paint: (context: OffscreenCanvasRenderingContext2D) => void) => {
  const [canvas, context] = makeCanvas(width, height, name);
  paint(context);
  return canvas;
};

export async function read(file: EngineFile, from: string, settings: Settings): Promise<Picture[]> {
  if (from === "pdf") return readPages(file, settings);
  const name = safeName(baseName(file.name));
  const source = { type: `image/${from === "jpg" ? "jpeg" : from}`, blob: file.blob };
  if (from === "gif") {
    const gif = decodeGif(new Uint8Array(await file.blob.arrayBuffer()), file.name);
    if (gif.frames.length > 1) settings.notes.add("Only the first frame of the animation is used");
    const canvas = draw(gif.width, gif.height, file.name, (context) => context.putImageData(new ImageData(new Uint8ClampedArray(gif.frames[0].data), gif.width, gif.height), 0, 0));
    return [{ name, canvas }];
  }
  const bitmap = await openImage(file);
  const canvas = draw(bitmap.width, bitmap.height, file.name, (context) => context.drawImage(bitmap, 0, 0));
  bitmap.close();
  return [{ name, canvas, source }];
}

const pixels = (canvas: OffscreenCanvas) => canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);

/** A copy on a solid color, for formats that cannot be see-through. */
const flattened = ({ canvas, name }: Picture, color: string) =>
  draw(canvas.width, canvas.height, name, (context) => {
    context.fillStyle = color;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(canvas, 0, 0);
  });

async function png(canvas: OffscreenCanvas) {
  return new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
}

async function icon(picture: Picture): Promise<Uint8Array<ArrayBuffer>> {
  const { canvas, name } = picture;
  const longest = Math.max(canvas.width, canvas.height);
  const sizes = [16, 32, 48, 256].filter((size) => size === 16 || size <= longest);
  const images = [];
  for (const size of sizes) {
    const scale = size / longest;
    const [w, h] = [canvas.width * scale, canvas.height * scale];
    const square = draw(size, size, name, (context) => {
      context.imageSmoothingQuality = "high";
      context.drawImage(canvas, (size - w) / 2, (size - h) / 2, w, h);
    });
    images.push({ width: size, height: size, png: await png(square) });
  }
  return writeIco(images);
}

export async function write(picture: Picture, to: string, settings: Settings): Promise<BlobPart> {
  const { canvas } = picture;
  if (to === "png") return canvas.convertToBlob({ type: "image/png" });
  if (to === "jpg") return encodeImage(flattened(picture, settings.background), "jpeg", settings.quality);
  if (to === "webp") return encodeImage(canvas, "webp", settings.quality);
  if (to === "bmp") return writeBmp(pixels(flattened(picture, settings.background)));
  if (to === "tiff") return writeTiff(pixels(canvas));
  if (to === "ico") return icon(picture);
  const { data, width, height } = pixels(canvas);
  return encodeGif({ width, height, plays: 1, frames: [{ data, delay: 100 }] }, { signal: settings.signal });
}

/** Every picture on a page of its own, in one PDF. */
export async function writePdf(pictures: Picture[], settings: Settings): Promise<Blob> {
  const pdf = await PDFDocument.create();
  for (const picture of pictures) {
    settings.signal.throwIfAborted();
    const { canvas, source } = picture;
    // A screen pixel is 1/96 inch, and a PDF page drawn from a PDF keeps its printed size.
    const scale = source ? 72 / 96 : 72 / settings.dpi;
    // A JPEG goes in as it is, so nothing is lost.
    const image = source?.type === "image/jpeg" ? await pdf.embedJpg(new Uint8Array(await source.blob.arrayBuffer())) : await pdf.embedPng(await png(canvas));
    const page = pdf.addPage([canvas.width * scale, canvas.height * scale]);
    page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
  }
  return pdfBlob(pdf);
}
