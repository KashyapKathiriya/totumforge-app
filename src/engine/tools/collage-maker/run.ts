import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { encodeImage, makeCanvas, openImage } from "../../core/image";
import { paint } from "../../core/picture";
import { count } from "../../core/text";
import { collageCells } from "./layout";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = inputs.files as FileItem[];
  if (files.length < 2) throw new ToolError("invalid_input", "A collage needs at least two pictures.", { fix: "Add another picture." });
  if (files.length > 36) throw new ToolError("too_large", `${files.length} pictures are too many for one collage.`, { fix: "Use up to 36." });
  const width = Number(options.width);
  const [a, b] = String(options.ratio).split(":").map(Number);
  const height = Math.round((width * b) / a);
  const share = (percent: unknown) => Math.round((Math.min(width, height) * Number(percent)) / 100);
  const cells = collageCells(
    files.length,
    String(options.layout),
    Number(options.columns),
    width,
    height,
    share(options.spacing),
    share(options.margin),
  );
  if (cells.some((cell) => cell.width < 8 || cell.height < 8))
    throw new ToolError("invalid_input", "The pictures would be too small to see.", { fix: "Use less spacing, a wider collage or fewer pictures." });

  // Says clearly when this browser cannot open pictures, before anything is drawn.
  (await openImage(files[0])).close();
  const [canvas, c] = makeCanvas(width, height, "The collage");
  const format = String(options.format);
  if (options.transparent && format !== "jpeg") c.clearRect(0, 0, width, height);
  else paint(c, String(options.background));
  c.imageSmoothingQuality = "high";
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    progress(i / files.length, file.name);
    const image = await openImage(file);
    const cell = cells[i];
    const fit = options.fit === "cover" ? Math.max : Math.min;
    const scale = fit(cell.width / image.width, cell.height / image.height);
    const [w, h] = [image.width * scale, image.height * scale];
    c.save();
    c.beginPath();
    c.roundRect(cell.x, cell.y, cell.width, cell.height, share(options.corners));
    c.clip();
    c.drawImage(image, cell.x + (cell.width - w) / 2, cell.y + (cell.height - h) / 2, w, h);
    c.restore();
    image.close();
  }
  const blob = await encodeImage(canvas, format, 90);
  return {
    kind: "file",
    file: { name: `collage.${format === "jpeg" ? "jpg" : format}`, blob, type: blob.type },
    facts: [count(files.length, "picture"), `${width} × ${height}`, formatBytes(blob.size)],
  };
};
