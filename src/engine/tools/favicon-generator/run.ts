import { type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { writeIco } from "../../core/ico";
import { encodeImage, makeCanvas, openImage } from "../../core/image";
import { paint } from "../../core/picture";
import { packFiles } from "../../core/zip";
import { htmlTags, manifest } from "./web";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  const { width, height } = image;
  const background = String(options.background);

  /** One square icon. `share` is how much of the square the picture may use. */
  const icon = async (size: number, share: number, fill: boolean) => {
    signal.throwIfAborted();
    const [canvas, context] = makeCanvas(size, size, file.name);
    if (fill) paint(context, background);
    const room = size * share;
    const scale = options.fit === "crop" ? room / Math.min(width, height) : room / Math.max(width, height);
    const [w, h] = [width * scale, height * scale];
    context.imageSmoothingQuality = "high";
    context.beginPath();
    context.rect((size - room) / 2, (size - room) / 2, room, room);
    context.clip();
    // Resizing first gives smoother small icons than one large step while drawing.
    const resized = await createImageBitmap(image, {
      resizeWidth: Math.max(1, Math.round(w)),
      resizeHeight: Math.max(1, Math.round(h)),
      resizeQuality: "high",
    });
    context.drawImage(resized, (size - w) / 2, (size - h) / 2, w, h);
    resized.close();
    return encodeImage(canvas, "png", 100);
  };

  const parts: EngineFile[] = [];
  const add = (name: string, blob: Blob) => parts.push({ name, blob, type: blob.type });
  const small = [];
  for (const size of [16, 32, 48]) {
    const blob = await icon(size, 1, false);
    small.push({ width: size, height: size, png: new Uint8Array(await blob.arrayBuffer()) });
  }
  add("favicon.ico", new Blob([writeIco(small)], { type: "image/x-icon" }));
  add("favicon-16x16.png", await icon(16, 1, false));
  add("favicon-32x32.png", await icon(32, 1, false));
  // iOS shows see-through parts as black, and Android cuts the maskable icon to a circle 80% wide.
  add("apple-touch-icon.png", await icon(180, 0.9, true));
  add("icon-192.png", await icon(192, 1, false));
  add("icon-512.png", await icon(512, 1, false));
  add("icon-maskable-512.png", await icon(512, 0.64, true));
  image.close();
  const color = String(options.color);
  add("site.webmanifest", new Blob([manifest(String(options.name).trim() || "My site", color, background)], { type: "application/manifest+json" }));
  add("head-tags.html", new Blob([htmlTags(color)], { type: "text/html" }));

  const facts = ["ICO with 16, 32 and 48 px", "7 files for the web and phones"];
  if (Math.min(width, height) < 512) facts.push("Start with 512 px or more for sharp large icons");
  return packFiles(parts, "icons", facts);
};
