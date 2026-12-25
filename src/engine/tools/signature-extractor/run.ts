import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { encodeImage, makeCanvas, openImage } from "../../core/image";
import { outputName } from "../../core/picture";
import { inkAlpha, inkBounds, inkMap, outlinePath } from "./trace";

const MAX_PIXELS = 16_000_000;
const INKS: Record<string, string> = { black: "#111111", blue: "#1a3a9e" };

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  signal.throwIfAborted();
  const { width, height } = image;
  if (width * height > MAX_PIXELS) {
    image.close();
    throw new ToolError("too_large", `${file.name} is ${width} × ${height} pixels.`, {
      fix: "Crop it to the signature, or resize it to 16 megapixels or less.",
    });
  }
  const [, context] = makeCanvas(width, height, file.name);
  context.drawImage(image, 0, 0);
  image.close();
  const source = context.getImageData(0, 0, width, height).data;
  const ink = inkMap(source, width, height);
  const threshold = Number(options.threshold) / 100;
  const bounds = inkBounds(ink, width, threshold);
  if (!bounds)
    throw new ToolError("invalid_input", `No ink was found in ${file.name}.`, { fix: "Lower the threshold, or use a sharper photo with dark ink." });

  const margin = Math.round(Math.max(bounds.width, bounds.height) * 0.03) + 2;
  const left = options.trim ? Math.max(0, bounds.x - margin) : 0;
  const top = options.trim ? Math.max(0, bounds.y - margin) : 0;
  const size = options.trim
    ? { width: Math.min(width, bounds.x + bounds.width + margin) - left, height: Math.min(height, bounds.y + bounds.height + margin) - top }
    : { width, height };
  const color = options.ink === "custom" ? String(options.color) : INKS[String(options.ink)];

  let blob: Blob;
  if (options.format === "svg") {
    signal.throwIfAborted();
    const cut = new Float32Array(size.width * size.height);
    for (let y = 0; y < size.height; y++) cut.set(ink.subarray((top + y) * width + left, (top + y) * width + left + size.width), y * size.width);
    const path = outlinePath(cut, size.width, size.height, threshold);
    blob = new Blob(
      [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${size.width} ${size.height}"><path fill="${color ?? "#111111"}" fill-rule="evenodd" d="${path}"/></svg>`,
      ],
      { type: "image/svg+xml" },
    );
  } else {
    const [canvas, output] = makeCanvas(size.width, size.height, file.name);
    const pixels = output.createImageData(size.width, size.height);
    const rgb = color ? [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) : null;
    for (let y = 0; y < size.height; y++)
      for (let x = 0; x < size.width; x++) {
        const from = (top + y) * width + left + x;
        const to = (y * size.width + x) * 4;
        pixels.data.set(rgb ?? source.subarray(from * 4, from * 4 + 3), to);
        pixels.data[to + 3] = inkAlpha(ink[from], threshold);
      }
    output.putImageData(pixels, 0, 0);
    blob = await encodeImage(canvas, "png", 100);
  }
  const facts = [`${size.width} × ${size.height}`, formatBytes(blob.size), "See-through background"];
  if (options.format === "svg" && !color) facts.push("SVG has one color, so black is used");
  return { kind: "file", file: { name: outputName(file, "-signature", blob.type), blob, type: blob.type }, facts };
};
