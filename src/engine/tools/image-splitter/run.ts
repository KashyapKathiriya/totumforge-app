import { type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { baseName, extensionFor, safeName } from "../../core/files";
import { encodeImage, makeCanvas, openImage } from "../../core/image";
import { paint, saveFormat } from "../../core/picture";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";
import { planPieces } from "./pieces";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  const pieces = planPieces(image.width, image.height, options);
  const format = await saveFormat(file, "same");
  const name = safeName(baseName(file.name));
  const parts: EngineFile[] = [];
  for (const [i, { x, y, width, height }] of pieces.entries()) {
    signal.throwIfAborted();
    progress(i / pieces.length, "Cutting");
    const [canvas, context] = makeCanvas(width, height, file.name);
    if (format === "jpeg") paint(context, "#ffffff");
    context.drawImage(image, x, y, width, height, 0, 0, width, height);
    const blob = await encodeImage(canvas, format, 92);
    parts.push({ name: `${name}-${String(i + 1).padStart(String(pieces.length).length, "0")}.${extensionFor(blob.type)}`, blob, type: blob.type });
  }
  image.close();
  return packFiles(parts, `${name}-pieces`, [
    count(parts.length, "piece"),
    `First is ${pieces[0].width} × ${pieces[0].height}`,
    "Numbered left to right, top to bottom",
  ]);
};
