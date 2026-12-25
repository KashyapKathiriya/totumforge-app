import { type FileItem, type RunTool } from "../../core/contract";
import { baseName, formatBytes, safeName } from "../../core/files";
import { makeCanvas, openImage } from "../../core/image";
import { textOutput } from "../../core/text";
import { ansiText, charactersFor, gridSize, htmlPage, plainText, toCells } from "./ascii";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const chars = charactersFor(String(options.set), String(options.custom));
  const image = await openImage(file);
  signal.throwIfAborted();
  const { columns, rows } = gridSize(image.width, image.height, Number(options.width));
  const [, c] = makeCanvas(columns, Math.min(rows, 2000), file.name);
  c.imageSmoothingQuality = "high";
  c.drawImage(image, 0, 0, columns, Math.min(rows, 2000));
  image.close();
  const cells = toCells(c.getImageData(0, 0, columns, c.canvas.height).data, columns, c.canvas.height, chars, Boolean(options.invert));
  const facts = [`${columns} × ${c.canvas.height} characters`];
  if (options.color === "html") {
    const blob = new Blob([htmlPage(cells, options.invert ? "#ffffff" : "#111111")], { type: "text/html" });
    return {
      kind: "file",
      file: { name: `${safeName(baseName(file.name))}-ascii.html`, blob, type: "text/html" },
      facts: [...facts, formatBytes(blob.size)],
    };
  }
  return textOutput(options.color === "ansi" ? ansiText(cells) : plainText(cells), facts);
};
