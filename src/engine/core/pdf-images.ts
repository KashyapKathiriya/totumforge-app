import { decodePDFRawStream, PDFArray, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFStream, type PDFDocument } from "@cantoo/pdf-lib";

export interface PdfImage {
  ref: PDFRef;
  stream: PDFRawStream;
  width: number;
  height: number;
  bits: number;
  filters: string[];
  /** "gray", "rgb", "cmyk", "indexed" or "other". */
  color: string;
  /** For indexed pictures: the colors, three bytes each. */
  palette?: Uint8Array;
  mask: boolean;
  /** The picture that says how see-through this one is. */
  softMask?: PDFRef;
}

const name = (value: string) => PDFName.of(value);
const plain = (value: unknown) => (value instanceof PDFName ? value.decodeText() : "");

export function filtersOf(stream: PDFRawStream): string[] {
  const filter = stream.dict.lookup(name("Filter"));
  if (filter instanceof PDFName) return [plain(filter)];
  if (filter instanceof PDFArray) return filter.asArray().map((_, i) => plain(filter.lookup(i)));
  return [];
}

function colorOf(pdf: PDFDocument, value: unknown, depth = 0): { color: string; palette?: Uint8Array } {
  const space = value instanceof PDFRef ? pdf.context.lookup(value) : value;
  if (space instanceof PDFName) {
    const simple: Record<string, string> = { DeviceGray: "gray", CalGray: "gray", DeviceRGB: "rgb", CalRGB: "rgb", DeviceCMYK: "cmyk" };
    return { color: simple[plain(space)] ?? "other" };
  }
  if (!(space instanceof PDFArray) || depth > 2) return { color: "other" };
  const kind = plain(space.lookup(0));
  if (kind === "CalGray") return { color: "gray" };
  if (kind === "CalRGB") return { color: "rgb" };
  if (kind === "ICCBased") {
    const profile = space.lookup(1);
    const parts = profile instanceof PDFStream ? profile.dict.lookup(name("N")) : undefined;
    const count = parts instanceof PDFNumber ? parts.asNumber() : 0;
    return { color: count === 1 ? "gray" : count === 3 ? "rgb" : count === 4 ? "cmyk" : "other" };
  }
  if (kind === "Indexed") {
    const base = colorOf(pdf, space.get(1), depth + 1).color;
    const table = space.lookup(3);
    const bytes =
      table instanceof PDFRawStream
        ? decodePDFRawStream(table).decode()
        : (table as unknown as { asBytes?: () => Uint8Array } | undefined)?.asBytes?.();
    if (!bytes || (base !== "rgb" && base !== "gray")) return { color: "other" };
    return { color: "indexed", palette: base === "rgb" ? bytes : Uint8Array.from({ length: bytes.length * 3 }, (_, i) => bytes[(i / 3) | 0]) };
  }
  return { color: "other" };
}

/** Every picture stored in the file. */
export function listImages(pdf: PDFDocument): PdfImage[] {
  const images: PdfImage[] = [];
  for (const [ref, stream] of pdf.context.enumerateIndirectObjects()) {
    if (!(stream instanceof PDFRawStream) || stream.dict.lookup(name("Subtype")) !== name("Image")) continue;
    const number = (key: string) => {
      const value = stream.dict.lookup(name(key));
      return value instanceof PDFNumber ? value.asNumber() : 0;
    };
    const mask = String(stream.dict.lookup(name("ImageMask"))) === "true";
    const softMask = stream.dict.get(name("SMask"));
    images.push({
      ref,
      stream,
      width: number("Width"),
      height: number("Height"),
      bits: mask ? 1 : number("BitsPerComponent"),
      filters: filtersOf(stream),
      ...(mask ? { color: "gray" } : colorOf(pdf, stream.dict.get(name("ColorSpace")))),
      mask,
      softMask: softMask instanceof PDFRef ? softMask : undefined,
    });
  }
  return images;
}

/** Undoes the general-purpose packing, and stops before a picture format such as JPEG. */
export function unpack(pdf: PDFDocument, image: Pick<PdfImage, "stream" | "filters">): Uint8Array {
  const { stream, filters } = image;
  const keep = ["DCTDecode", "JPXDecode", "CCITTFaxDecode", "JBIG2Decode"].includes(filters[filters.length - 1] ?? "");
  const undo = keep ? filters.slice(0, -1) : filters;
  if (!undo.length) return stream.contents;
  const given = stream.dict.lookup(name("DecodeParms"));
  const parms = given instanceof PDFArray ? given.asArray().slice(0, undo.length) : given;
  const dict = pdf.context.obj({ Filter: undo });
  if (parms) dict.set(name("DecodeParms"), Array.isArray(parms) ? pdf.context.obj(parms) : parms);
  return decodePDFRawStream({ dict, contents: stream.contents } as unknown as PDFRawStream).decode();
}

/** Samples of an unpacked picture, one row after another, with any row prediction undone. */
export function readSamples(pdf: PDFDocument, image: PdfImage): Uint8Array | null {
  const data = unpack(pdf, image);
  const colors = image.color === "rgb" ? 3 : image.color === "cmyk" ? 4 : 1;
  const stride = Math.ceil((image.width * colors * image.bits) / 8);
  let parms = image.stream.dict.lookup(name("DecodeParms"));
  if (parms instanceof PDFArray) parms = parms.lookup(parms.size() - 1);
  const predictor = parms && "lookup" in parms ? (parms as import("@cantoo/pdf-lib").PDFDict).lookup(name("Predictor")) : undefined;
  const kind = predictor instanceof PDFNumber ? predictor.asNumber() : 1;
  const step = Math.max(1, Math.ceil((colors * image.bits) / 8));
  const length = stride * image.height;
  if (kind === 1) return data.length >= length ? data.subarray(0, length) : null;
  const out = new Uint8Array(length);
  if (kind === 2) {
    if (image.bits !== 8 || data.length < length) return null;
    for (let i = 0; i < length; i++) out[i] = data[i] + (i % stride >= step ? out[i - step] : 0);
    return out;
  }
  if (data.length < (stride + 1) * image.height) return null;
  for (let row = 0; row < image.height; row++) {
    const filter = data[row * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const i = row * stride + x;
      const left = x >= step ? out[i - step] : 0;
      const up = row ? out[i - stride] : 0;
      const corner = row && x >= step ? out[i - stride - step] : 0;
      let guess = 0;
      if (filter === 1) guess = left;
      else if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      out[i] = data[row * (stride + 1) + 1 + x] + guess;
    }
  }
  return out;
}
