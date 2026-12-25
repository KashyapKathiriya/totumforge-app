import { type EngineFile, ToolError, type RunTool } from "../../core/contract";
import { extensionFor, formatBytes } from "../../core/files";
import { encodeImage, makeCanvas } from "../../core/image";
import { paint } from "../../core/picture";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";
import { fontSize, parseSizes, placeholderSvg, type Size } from "./plan";

async function raster(size: Size, label: string, background: string, color: string, format: string) {
  if (typeof OffscreenCanvas !== "function")
    throw new ToolError("browser_unsupported", `This browser cannot draw a ${format.toUpperCase()} in the background.`, { fix: "Save as SVG." });
  const [canvas, context] = makeCanvas(size.width, size.height, "The picture");
  paint(context, background);
  context.fillStyle = color;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `${fontSize(size, label)}px sans-serif`;
  context.fillText(label, size.width / 2, size.height / 2, size.width * 0.95);
  return encodeImage(canvas, format, 90);
}

export const run: RunTool = async (inputs, options, { signal }) => {
  const sizes = parseSizes(String(inputs.sizes ?? ""));
  const format = String(options.format);
  const [background, color] = [String(options.background), String(options.color)];
  const parts: EngineFile[] = [];
  const used = new Map<string, number>();
  for (const size of sizes) {
    signal.throwIfAborted();
    const label = String(options.label).trim() || `${size.width} × ${size.height}`;
    const blob =
      format === "svg"
        ? new Blob([placeholderSvg(size, label, background, color)], { type: "image/svg+xml" })
        : await raster(size, label, background, color, format);
    const name = `placeholder-${size.width}x${size.height}`;
    const n = (used.get(name) ?? 0) + 1;
    used.set(name, n);
    parts.push({ name: `${name}${n > 1 ? `-${n}` : ""}.${extensionFor(blob.type)}`, blob, type: blob.type });
  }
  const total = parts.reduce((sum, part) => sum + part.blob.size, 0);
  return packFiles(parts, "placeholders", [count(parts.length, "picture"), formatBytes(total)]);
};
