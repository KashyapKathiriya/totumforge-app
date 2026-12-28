import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes, sniffFile } from "../../core/files";
import { encodeImage, makeCanvas, openImage } from "../../core/image";
import { outputName, paint } from "../../core/picture";
import { bestQuality } from "../../core/quality-search";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  signal.throwIfAborted();
  const { width, height } = image;
  const original = await sniffFile(file.blob);
  // PNG cannot be made smaller by lowering quality, so "same" turns it into WebP.
  const format = options.format !== "same" ? String(options.format) : original === "image/jpeg" ? "jpeg" : "webp";

  const draw = (scale: number) => {
    const [canvas, context] = makeCanvas(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), file.name);
    if (format === "jpeg") paint(context, String(options.background));
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  };

  let canvas = draw(1);
  let blob: Blob;
  let quality = Number(options.quality);
  if (options.by === "size") {
    const target = Number(options.target) * 1024;
    let found = await bestQuality((q) => encodeImage(canvas, format, q), target);
    // When quality alone is not enough, the picture gets smaller in steps.
    let scale = 1;
    while (!found && Math.max(canvas.width, canvas.height) > 16) {
      signal.throwIfAborted();
      scale *= 0.8;
      progress(1 - scale, "Making it smaller");
      canvas = draw(scale);
      found = await bestQuality((q) => encodeImage(canvas, format, q), target);
    }
    if (!found)
      throw new ToolError("invalid_input", `${file.name} cannot be made as small as ${options.target} KB.`, { fix: "Choose a larger target size." });
    ({ blob, quality } = found);
  } else blob = await encodeImage(canvas, format, quality);
  image.close();

  const facts: string[] = [];
  const resized = canvas.width !== width;
  // A compressor must not hand back a larger file of the same kind.
  const keep =
    !resized &&
    blob.size >= file.blob.size &&
    blob.type === original &&
    (options.by === "quality" || file.blob.size <= Number(options.target) * 1024);
  if (keep) blob = file.blob;
  const change = Math.round((1 - blob.size / file.blob.size) * 100);
  facts.push(`${formatBytes(file.blob.size)} to ${formatBytes(blob.size)}`);
  facts.push(keep ? "Already as small as this gets, so it is unchanged" : change >= 0 ? `${change}% smaller` : `${-change}% larger`);
  if (!keep) facts.push(`Quality ${quality}%`);
  if (resized) facts.push(`Scaled to ${canvas.width} × ${canvas.height}`);

  const type = keep ? original : blob.type;
  return {
    kind: "file",
    file: { name: outputName(file, "-small", type), blob, type },
    facts,
    image: { from: { width, height }, to: { width: canvas.width, height: canvas.height } },
  };
};
