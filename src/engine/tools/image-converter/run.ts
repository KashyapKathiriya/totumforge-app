import type { FileItem, RunTool } from "../../core/contract";
import { baseName, extensionFor, formatBytes, safeName } from "../../core/files";
import { encodeImage, makeCanvas, openImage } from "../../core/image";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  signal.throwIfAborted();

  const { width, height } = image;
  const [canvas, context] = makeCanvas(width, height, file.name);
  if (options.format === "jpeg") {
    context.fillStyle = String(options.background);
    context.fillRect(0, 0, width, height);
  }
  context.drawImage(image, 0, 0);
  image.close();

  const blob = await encodeImage(canvas, String(options.format), Number(options.quality));
  const { type } = blob;

  const change = Math.round((1 - blob.size / file.blob.size) * 100);
  return {
    kind: "file",
    file: { name: `${safeName(baseName(file.name))}.${extensionFor(type)}`, blob, type },
    facts: [
      `${width} × ${height}`,
      `${formatBytes(file.blob.size)} to ${formatBytes(blob.size)}`,
      change > 0 ? `${change}% smaller` : change < 0 ? `${-change}% larger` : "Same size",
    ],
    image: { from: { width, height }, to: { width, height } },
  };
};
