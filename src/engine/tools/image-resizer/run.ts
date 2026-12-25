import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { baseName, extensionFor, formatBytes, safeName, sniffFile } from "../../core/files";
import { encodeImage, makeCanvas, MAX_PIXELS, openImage } from "../../core/image";
import { planSize } from "./size";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  signal.throwIfAborted();
  const { width, height } = image;
  const { canvas: size, from, to } = planSize(image, options);
  if (size.width * size.height > MAX_PIXELS) {
    image.close();
    throw new ToolError("too_large", `${size.width} × ${size.height} pixels is too large.`, { fix: "Choose a size up to 100 megapixels." });
  }

  // A type that browsers cannot write becomes PNG, which loses nothing.
  const original = (await sniffFile(file.blob)).replace("image/", "");
  const format = options.format === "same" ? (/^(png|jpeg|webp)$/.test(original) ? original : "png") : String(options.format);

  // Halving step by step first keeps thin lines smooth, because browsers skip pixels in one large step.
  let source: ImageBitmap | OffscreenCanvas = image;
  let part = from;
  while (part.width > to.width * 2 && part.height > to.height * 2) {
    signal.throwIfAborted();
    const half = { x: 0, y: 0, width: Math.round(part.width / 2), height: Math.round(part.height / 2) };
    const [canvas, context] = makeCanvas(half.width, half.height, file.name);
    context.imageSmoothingQuality = "high";
    context.drawImage(source, part.x, part.y, part.width, part.height, 0, 0, half.width, half.height);
    source = canvas;
    part = half;
  }
  const [canvas, context] = makeCanvas(size.width, size.height, file.name);
  const padded = to.width < size.width || to.height < size.height;
  if (format === "jpeg" || padded) {
    context.fillStyle = String(options.background);
    context.fillRect(0, 0, size.width, size.height);
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(source, part.x, part.y, part.width, part.height, to.x, to.y, to.width, to.height);
  image.close();

  const blob = await encodeImage(canvas, format, Number(options.quality));
  const same = size.width === width && size.height === height;
  return {
    kind: "file",
    file: { name: `${safeName(baseName(file.name))}-${size.width}x${size.height}.${extensionFor(blob.type)}`, blob, type: blob.type },
    facts: [
      `${width} × ${height} to ${size.width} × ${size.height}`,
      `${formatBytes(file.blob.size)} to ${formatBytes(blob.size)}`,
      same ? "Already this size" : `${size.width} × ${size.height}`,
    ],
    image: { from: { width, height }, to: size },
  };
};
