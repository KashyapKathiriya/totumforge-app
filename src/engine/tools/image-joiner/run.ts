import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { encodeImage, makeCanvas, MAX_PIXELS, openImage } from "../../core/image";
import { paint } from "../../core/picture";
import { count } from "../../core/text";
import { planJoin, type Join } from "./layout";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = inputs.files as FileItem[];
  if (files.length < 2) throw new ToolError("invalid_input", "Joining needs two pictures or more.", { fix: "Add another picture." });
  if (files.length > 100) throw new ToolError("too_large", `${files.length} pictures are too many.`, { fix: "Join up to 100 at a time." });
  const images: ImageBitmap[] = [];
  let pixelsOpen = 0;
  try {
    for (const [i, file] of files.entries()) {
      signal.throwIfAborted();
      progress(i / files.length, file.name);
      images.push(await openImage(file));
      pixelsOpen += images[i].width * images[i].height;
      if (pixelsOpen > MAX_PIXELS * 2)
        throw new ToolError("too_large", "These pictures are too large to hold at once.", { fix: "Join fewer or smaller pictures." });
    }
    const plan = planJoin(images, {
      direction: options.direction as Join["direction"],
      align: options.align as Join["align"],
      match: Boolean(options.match),
      gap: Number(options.gap),
    });
    if (plan.width * plan.height > MAX_PIXELS)
      throw new ToolError("too_large", `The result would be ${plan.width} × ${plan.height} pixels.`, { fix: "Join fewer or smaller pictures." });
    const format = String(options.format);
    const [canvas, context] = makeCanvas(plan.width, plan.height, "The result");
    if (format === "jpeg" || !options.clear) paint(context, String(options.background));
    context.imageSmoothingQuality = "high";
    plan.places.forEach(({ x, y, width, height }, i) => context.drawImage(images[i], x, y, width, height));
    const blob = await encodeImage(canvas, format, 92);
    return {
      kind: "file",
      file: { name: `joined.${format === "jpeg" ? "jpg" : format}`, blob, type: blob.type },
      facts: [count(files.length, "picture"), `${plan.width} × ${plan.height}`, formatBytes(blob.size)],
    };
  } finally {
    images.forEach((image) => image.close());
  }
};
