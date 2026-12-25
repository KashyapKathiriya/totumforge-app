import { PDFArray, PDFName, PDFNumber, type PDFDocument } from "@cantoo/pdf-lib";
import { readSamples, type PdfImage } from "../../core/pdf-images";

/** Turns stored samples into 8-bit gray or RGB. Null when the kind of picture is not handled. */
export function toPixels(pdf: PDFDocument, image: PdfImage): { data: Uint8Array; channels: 1 | 3 } | null {
  const { width, height, bits, color } = image;
  if (!["gray", "rgb", "indexed"].includes(color) || ![1, 2, 4, 8, 16].includes(bits) || (color === "rgb" && bits < 8)) return null;
  const samples = readSamples(pdf, image);
  if (!samples) return null;
  const colors = color === "rgb" ? 3 : 1;
  const stride = Math.ceil((width * colors * bits) / 8);
  const read = (x: number, y: number) => {
    if (bits === 8) return samples[y * stride + x];
    // The high byte is enough for an 8-bit picture.
    if (bits === 16) return samples[y * stride + x * 2];
    const bit = x * bits;
    return (samples[y * stride + (bit >> 3)] >> (8 - bits - (bit & 7))) & ((1 << bits) - 1);
  };
  const decode = image.stream.dict.lookup(PDFName.of("Decode"));
  const range = decode instanceof PDFArray ? decode.asArray().map((_, i) => (decode.lookup(i) as PDFNumber).asNumber()) : [];
  const inverted = color !== "indexed" && range[0] > range[1];
  const most = bits >= 8 ? 255 : (1 << bits) - 1;
  const channels = color === "gray" ? 1 : 3;
  const data = new Uint8Array(width * height * channels);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * channels;
      if (color === "indexed") {
        const entry = read(x, y) * 3;
        for (let c = 0; c < 3; c++) data[at + c] = image.palette![entry + c] ?? 0;
        continue;
      }
      for (let c = 0; c < channels; c++) {
        const value = Math.round((read(x * colors + c, y) * 255) / most);
        data[at + c] = inverted ? 255 - value : value;
      }
    }
  return { data, channels };
}
