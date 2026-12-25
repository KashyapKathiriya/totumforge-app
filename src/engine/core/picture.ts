import type { EngineFile, FileOutput } from "./contract";
import { baseName, extensionFor, formatBytes, safeName, sniffFile } from "./files";
import { encodeImage } from "./image";

/** "same" keeps JPEG, PNG and WebP. Anything browsers cannot write becomes PNG, which loses nothing. */
export async function saveFormat(file: EngineFile, chosen: string): Promise<string> {
  if (chosen !== "same") return chosen;
  const original = (await sniffFile(file.blob)).replace("image/", "");
  return /^(png|jpeg|webp)$/.test(original) ? original : "png";
}

/** JPEG has no transparency, so it needs a color underneath before drawing. */
export function paint(context: OffscreenCanvasRenderingContext2D, color: string) {
  context.fillStyle = color;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
}

export const outputName = (file: EngineFile, suffix: string, type: string) => `${safeName(baseName(file.name))}${suffix}.${extensionFor(type)}`;

export async function pictureOutput(
  file: EngineFile,
  canvas: OffscreenCanvas,
  format: string,
  suffix: string,
  from: { width: number; height: number },
  facts: string[] = [],
  quality = 92,
): Promise<FileOutput> {
  const blob = await encodeImage(canvas, format, quality);
  const to = { width: canvas.width, height: canvas.height };
  return {
    kind: "file",
    file: { name: outputName(file, suffix, blob.type), blob, type: blob.type },
    facts: [`${to.width} × ${to.height}`, formatBytes(blob.size), ...facts],
    image: { from, to },
  };
}
