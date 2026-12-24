import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { baseName, extensionFor, formatBytes, safeName } from "../../core/files";
import { openImage } from "../../core/image";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  signal.throwIfAborted();

  const { width, height } = image;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) throw new ToolError("too_large", `${file.name} is too large for this browser.`, { fix: "Try a smaller image." });
  if (options.format === "jpeg") {
    context.fillStyle = String(options.background);
    context.fillRect(0, 0, width, height);
  }
  context.drawImage(image, 0, 0);
  image.close();

  const type = `image/${options.format}`;
  const blob = await canvas.convertToBlob({ type, quality: Number(options.quality) / 100 });
  // Browsers fall back to PNG without saying so when they cannot write a format.
  if (blob.type !== type)
    throw new ToolError("browser_unsupported", `This browser cannot save ${String(options.format).toUpperCase()} images.`, {
      fix: "Choose another format, or use Chrome, Edge or Firefox.",
    });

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
