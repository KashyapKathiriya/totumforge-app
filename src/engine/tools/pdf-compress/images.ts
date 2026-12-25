import { PDFName, PDFRawStream, type PDFDocument } from "@cantoo/pdf-lib";
import { listImages, readSamples, unpack, type PdfImage } from "../../core/pdf-images";
import { placements, type Shown } from "./placements";

const MOST_PIXELS = 50_000_000;
const name = (value: string) => PDFName.of(value);

/** The pixel size that gives at most the wanted DPI where the picture is largest. */
export function targetSize(width: number, height: number, shown: Shown | undefined, dpi: number): [number, number] {
  if (!shown || !shown.width || !shown.height) return [width, height];
  const scale = Math.min(1, Math.max(((shown.width / 72) * dpi) / width, ((shown.height / 72) * dpi) / height));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

/** Takes the camera notes out of a JPEG. A PDF reader ignores their turn, so the browser must too. */
function withoutExif(jpeg: Uint8Array): Uint8Array {
  const keep = [jpeg.subarray(0, 2)];
  let at = 2;
  while (at + 4 <= jpeg.length && jpeg[at] === 0xff && jpeg[at + 1] !== 0xda) {
    const end = at + 2 + (jpeg[at + 2] << 8) + jpeg[at + 3];
    if (jpeg[at + 1] !== 0xe1) keep.push(jpeg.subarray(at, end));
    at = end;
  }
  keep.push(jpeg.subarray(at));
  const out = new Uint8Array(keep.reduce((sum, part) => sum + part.length, 0));
  keep.reduce((offset, part) => (out.set(part, offset), offset + part.length), 0);
  return out;
}

/** Only pictures whose colors survive a trip through a canvas. */
function suited(image: PdfImage) {
  const { dict } = image.stream;
  const last = image.filters[image.filters.length - 1];
  return (
    !image.mask &&
    image.bits === 8 &&
    (image.color === "rgb" || image.color === "gray") &&
    !dict.has(name("Mask")) &&
    !dict.has(name("Decode")) &&
    last !== "JPXDecode" &&
    last !== "CCITTFaxDecode" &&
    last !== "JBIG2Decode" &&
    image.width > 0 &&
    image.width * image.height <= MOST_PIXELS
  );
}

async function decode(pdf: PDFDocument, image: PdfImage): Promise<ImageBitmap | null> {
  if (image.filters[image.filters.length - 1] === "DCTDecode") {
    const jpeg = withoutExif(unpack(pdf, image));
    return createImageBitmap(new Blob([jpeg as Uint8Array<ArrayBuffer>], { type: "image/jpeg" }), { colorSpaceConversion: "none" });
  }
  const samples = readSamples(pdf, image);
  if (!samples) return null;
  const { width, height } = image;
  const rgba = new Uint8ClampedArray(width * height * 4).fill(255);
  const channels = image.color === "rgb" ? 3 : 1;
  for (let i = 0; i < width * height; i++) for (let c = 0; c < 3; c++) rgba[i * 4 + c] = samples[i * channels + (channels === 3 ? c : 0)];
  return createImageBitmap(new ImageData(rgba, width, height), { colorSpaceConversion: "none" });
}

/** Saves large pictures smaller, as JPEG. Returns how many changed. */
export async function shrinkImages(
  pdf: PDFDocument,
  dpi: number,
  quality: number,
  step: (fraction: number) => void,
): Promise<{ changed: number; total: number }> {
  const images = listImages(pdf);
  const masks = new Set(images.map((image) => image.softMask));
  const usable = images.filter((image) => !masks.has(image.ref));
  const shown = placements(pdf);
  let changed = 0;
  for (const [i, image] of usable.entries()) {
    step(i / usable.length);
    if (!suited(image) || image.stream.contents.length < 4096) continue;
    try {
      const bitmap = await decode(pdf, image);
      if (!bitmap) continue;
      const [width, height] = targetSize(image.width, image.height, shown.get(image.ref), dpi);
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext("2d", { colorSpace: "srgb" });
      if (!context) continue;
      context.imageSmoothingQuality = "high";
      context.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
      const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: quality / 100 });
      if (blob.type !== "image/jpeg" || blob.size > image.stream.contents.length * 0.95) continue;
      const dict = image.stream.dict;
      dict.set(name("Width"), pdf.context.obj(width));
      dict.set(name("Height"), pdf.context.obj(height));
      dict.set(name("Filter"), name("DCTDecode"));
      dict.delete(name("DecodeParms"));
      // The canvas writes three color channels, so a gray picture needs a new color space.
      if (image.color === "gray") dict.set(name("ColorSpace"), name("DeviceRGB"));
      pdf.context.assign(image.ref, PDFRawStream.of(dict, new Uint8Array(await blob.arrayBuffer())));
      changed++;
    } catch {
      // A picture the browser cannot read stays as it is.
    }
  }
  return { changed, total: usable.length };
}
