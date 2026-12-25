import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName } from "../../core/files";
import { openPdf } from "../../core/pdf";
import { listImages, unpack } from "../../core/pdf-images";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";
import { toPixels } from "./pixels";
import { encodePng } from "./png";

const MOST_PIXELS = 50_000_000;
const MOST_TOTAL = 400_000_000;

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const pdf = await openPdf(file, { password: String(options.password), fix: "Type its password under More options." });
  const images = listImages(pdf);
  if (!images.length)
    throw new ToolError("invalid_input", `${file.name} holds no pictures.`, {
      fix: "Drawings made of shapes are not pictures. To save pages as pictures, use PDF to images.",
    });
  // Masks only say how see-through another picture is.
  const masks = new Set(images.map((image) => image.softMask));
  const wanted = images.filter((image) => !masks.has(image.ref) && !image.mask && Math.min(image.width, image.height) >= Number(options.min));
  const base = safeName(baseName(file.name));
  const parts: EngineFile[] = [];
  let [unreadable, opaque, total] = [0, 0, 0];
  for (const [i, image] of wanted.entries()) {
    signal.throwIfAborted();
    progress(i / wanted.length, `Picture ${i + 1} of ${wanted.length}`);
    const last = image.filters[image.filters.length - 1];
    const add = (blob: Blob, extension: string) =>
      parts.push({ name: `${base} ${String(parts.length + 1).padStart(String(wanted.length).length, "0")}.${extension}`, blob, type: blob.type });
    try {
      if (last === "DCTDecode" || last === "JPXDecode") {
        // These are complete picture files already, so they are saved byte for byte.
        const type = last === "DCTDecode" ? "image/jpeg" : "image/jp2";
        add(new Blob([unpack(pdf, image) as Uint8Array<ArrayBuffer>], { type }), last === "DCTDecode" ? "jpg" : "jp2");
        if (image.softMask) opaque++;
        continue;
      }
      total += image.width * image.height;
      if (total > MOST_TOTAL) throw new ToolError("too_large", "The pictures are too large together.", { fix: "Raise the smallest size." });
      const pixels = image.width * image.height <= MOST_PIXELS && last !== "CCITTFaxDecode" && last !== "JBIG2Decode" ? toPixels(pdf, image) : null;
      if (!pixels) {
        unreadable++;
        continue;
      }
      let { data } = pixels;
      let channels: 1 | 3 | 4 = pixels.channels;
      const mask = images.find((other) => other.ref === image.softMask);
      if (mask) {
        const fits = mask.width === image.width && mask.height === image.height && !["DCTDecode", "JPXDecode"].includes(mask.filters.at(-1) ?? "");
        const alpha = fits ? toPixels(pdf, mask) : null;
        if (alpha?.channels === 1) {
          const rgba = new Uint8Array(image.width * image.height * 4);
          for (let p = 0; p < image.width * image.height; p++) {
            for (let c = 0; c < 3; c++) rgba[p * 4 + c] = data[p * channels + (channels === 3 ? c : 0)];
            rgba[p * 4 + 3] = alpha.data[p];
          }
          [data, channels] = [rgba, 4];
        } else opaque++;
      }
      add(encodePng(data, image.width, image.height, channels), "png");
    } catch (error) {
      if (error instanceof ToolError) throw error;
      unreadable++;
    }
  }
  if (!parts.length)
    throw new ToolError("invalid_input", wanted.length ? "None of the pictures can be saved." : "Every picture is below the smallest size.", {
      fix: wanted.length ? "They use formats such as fax or CMYK. Use PDF to images instead." : "Lower the smallest size.",
    });
  const facts = [count(parts.length, "picture"), formatBytes(parts.reduce((sum, part) => sum + part.blob.size, 0))];
  const small = images.filter((image) => !masks.has(image.ref) && !image.mask).length - wanted.length;
  if (small) facts.push(`${small} below the smallest size`);
  if (unreadable) facts.push(`${unreadable} in formats that cannot be saved`);
  if (opaque) facts.push(`${opaque} saved without transparency`);
  return packFiles(parts, `${base} pictures`, facts);
};
