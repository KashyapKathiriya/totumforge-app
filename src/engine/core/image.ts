import { ToolError, type EngineFile } from "./contract";
import { sniffFile } from "./files";

const MAX_PIXELS = 100_000_000;

/** Opens an image with the browser's own decoder and gives a clear reason when that fails. */
export async function openImage(file: EngineFile): Promise<ImageBitmap> {
  if (typeof createImageBitmap !== "function" || typeof OffscreenCanvas !== "function")
    throw new ToolError("browser_unsupported", "This browser cannot edit images in the background.", {
      fix: "Update it, or use a current version of Chrome, Edge, Firefox or Safari 17.",
    });
  const type = await sniffFile(file.blob);
  if (type === "image/svg+xml")
    throw new ToolError("unsupported_format", `${file.name} is an SVG drawing without fixed pixels.`, {
      fix: "Open it in an image editor and export a PNG.",
    });
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file.blob);
  } catch (error) {
    throw new ToolError(
      "unsupported_format",
      type === "image/heic" ? `${file.name} is a HEIC photo, which this browser cannot open.` : `${file.name} cannot be opened.`,
      {
        fix:
          type === "image/heic"
            ? "Export it as JPEG first, or use Safari, which reads HEIC."
            : "The file is damaged or not an image this browser reads. Export it as JPEG or PNG and try again.",
        details: error instanceof Error ? error.message : undefined,
      },
    );
  }
  if (image.width * image.height > MAX_PIXELS) {
    const size = `${image.width} × ${image.height}`;
    image.close();
    throw new ToolError("too_large", `${file.name} is ${size} pixels.`, { fix: "Use an image up to 100 megapixels." });
  }
  return image;
}
