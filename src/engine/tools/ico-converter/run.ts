import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { baseName, safeName } from "../../core/files";
import { writeIco } from "../../core/ico";
import { encodeImage, makeCanvas, openImage } from "../../core/image";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";
import { isIcon, readIco } from "./ico";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  if (file.blob.size > 30 * 1024 * 1024) throw new ToolError("too_large", `${file.name} is too large.`, { fix: "Use a file up to 30 MB." });
  const bytes = new Uint8Array(await file.blob.arrayBuffer());
  const name = safeName(baseName(file.name));

  if (isIcon(bytes)) {
    const used = new Set<string>();
    const parts: EngineFile[] = readIco(bytes, file.name).map(({ width, height, bits, png }, i) => {
      let part = `${name}-${width}x${height}.png`;
      if (used.has(part)) part = `${name}-${width}x${height}-${bits}bit-${i + 1}.png`;
      used.add(part);
      return { name: part, blob: new Blob([png], { type: "image/png" }), type: "image/png" };
    });
    const sizes = readIco(bytes, file.name).map(({ width, height }) => `${width}×${height}`);
    return packFiles(parts, `${name}-png`, [`${count(parts.length, "picture")} inside`, sizes.join(", ")]);
  }

  const sizes = [16, 24, 32, 48, 64, 128, 256].filter((size) => options[`s${size}`]);
  if (!sizes.length) throw new ToolError("invalid_input", "No icon size is switched on.", { fix: "Switch on at least one size." });
  const image = await openImage(file);
  const images = [];
  for (const size of sizes) {
    signal.throwIfAborted();
    const scale = size / Math.max(image.width, image.height);
    const [width, height] = [Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale))];
    const resized = await createImageBitmap(image, { resizeWidth: width, resizeHeight: height, resizeQuality: "high" });
    // Icons are square, so other shapes get see-through edges.
    const [canvas, context] = makeCanvas(size, size, file.name);
    context.drawImage(resized, Math.round((size - width) / 2), Math.round((size - height) / 2));
    resized.close();
    images.push({ width: size, height: size, png: new Uint8Array(await (await encodeImage(canvas, "png", 100)).arrayBuffer()) });
  }
  const small = Math.max(image.width, image.height) < Math.max(...sizes);
  image.close();
  const blob = new Blob([writeIco(images)], { type: "image/x-icon" });
  const facts = [`${count(sizes.length, "size")}: ${sizes.join(", ")} px`];
  if (small) facts.push("The source is smaller than the largest size");
  return { kind: "file", file: { name: `${name}.ico`, blob, type: blob.type }, facts };
};
