import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { formatBytes, sniffFile } from "../../core/files";
import { MAX_PIXELS, makeCanvas, openImage } from "../../core/image";
import { encodePng } from "../../core/png-write";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";
import { findSprites, gridBoxes, packBoxes, readMap, sheetCss, sheetJson, spriteNames, type Box } from "./sheet";

const part = (name: string, text: string, type: string): EngineFile => ({ name, blob: new Blob([text], { type }), type });

async function pack(files: FileItem[], padding: number, layout: string, signal: AbortSignal) {
  if (files.length > 500) throw new ToolError("too_large", `${files.length} pictures are too many.`, { fix: "Pack up to 500 at a time." });
  const images: ImageBitmap[] = [];
  try {
    let pixels = 0;
    for (const file of files) {
      signal.throwIfAborted();
      const image = await openImage(file);
      images.push(image);
      pixels += image.width * image.height;
      if (pixels > MAX_PIXELS / 2)
        throw new ToolError("too_large", "Together these pictures are too large.", { fix: "Use smaller or fewer pictures." });
    }
    const names = spriteNames(files.map((f) => f.name));
    const sheet = packBoxes(
      images.map(({ width, height }, i) => ({ name: names[i], width, height })),
      padding,
      layout,
    );
    if (sheet.width > 16_384 || sheet.height > 16_384 || sheet.width * sheet.height > MAX_PIXELS)
      throw new ToolError("too_large", `The sheet would be ${sheet.width} × ${sheet.height} pixels.`, {
        fix: "Choose the compact layout, or use fewer pictures.",
      });
    const [canvas, c] = makeCanvas(sheet.width, sheet.height, "The sheet");
    sheet.boxes.forEach((box, i) => c.drawImage(images[i], box.x, box.y));
    const png = await canvas.convertToBlob({ type: "image/png" });
    const parts = [
      { name: "sprites.png", blob: png, type: "image/png" },
      part("sprites.css", sheetCss(sheet, "sprites.png"), "text/css"),
      part("sprites.json", sheetJson(sheet, "sprites.png"), "application/json"),
    ];
    return packFiles(parts, "sprite-sheet", [count(files.length, "sprite"), `${sheet.width} × ${sheet.height}`, formatBytes(png.size)]);
  } finally {
    images.forEach((image) => image.close());
  }
}

export const run: RunTool = async (inputs, options, { signal }) => {
  const files = inputs.files as FileItem[];
  const types = await Promise.all(files.map((file) => sniffFile(file.blob)));
  const maps = files.filter((_, i) => types[i] === "text/plain");
  const pictures = files.filter((_, i) => types[i] !== "text/plain");
  if (!pictures.length) throw new ToolError("invalid_input", "There is no picture.", { fix: "Add the pictures to pack, or a sheet to cut." });

  if (options.action === "pack") {
    if (maps.length) throw new ToolError("invalid_input", `${maps[0].name} is not a picture.`, { fix: "Remove it, or choose Unpack." });
    return pack(pictures, Number(options.padding), String(options.layout), signal);
  }

  if (pictures.length > 1 || maps.length > 1)
    throw new ToolError("invalid_input", "Unpacking takes one sheet and at most one JSON map.", { fix: "Remove the other files." });
  const by = maps.length ? "map" : String(options.by);
  const map = maps.length ? readMap(await maps[0].blob.text()) : null;
  const image = await openImage(pictures[0]);
  const { width, height } = image;
  const [, c] = makeCanvas(width, height, pictures[0].name);
  c.drawImage(image, 0, 0);
  image.close();
  let boxes: Box[];
  if (by === "map") {
    boxes = map!;
    const outside = boxes.find((b) => b.x + b.width > width || b.y + b.height > height);
    if (outside)
      throw new ToolError("invalid_input", `"${outside.name}" lies outside the ${width} × ${height} sheet.`, {
        fix: "Use the map made for this sheet.",
      });
  } else if (by === "grid") boxes = gridBoxes(width, height, Number(options.cellWidth), Number(options.cellHeight), Number(options.gap));
  else boxes = findSprites(c.getImageData(0, 0, width, height).data, width, height);
  if (boxes.length > 2000) throw new ToolError("too_large", `${boxes.length} sprites are too many.`, { fix: "Cut up to 2000 at a time." });

  const names = spriteNames(boxes.map((b) => b.name));
  const parts: EngineFile[] = [];
  let total = 0;
  for (const [i, box] of boxes.entries()) {
    signal.throwIfAborted();
    total += box.width * box.height;
    if (total > MAX_PIXELS) throw new ToolError("too_large", "Together these sprites are too large.", { fix: "Cut fewer at a time." });
    const data = c.getImageData(box.x, box.y, box.width, box.height).data;
    // Empty grid cells are left out.
    if (by === "grid" && data.every((v, at) => at % 4 !== 3 || !v)) continue;
    parts.push({ name: `${names[i]}.png`, blob: encodePng(box.width, box.height, data), type: "image/png" });
  }
  if (!parts.length) throw new ToolError("invalid_input", "No sprites were found.", { fix: "The sheet is empty. Choose another." });
  return packFiles(parts, "sprites", [count(parts.length, "sprite")]);
};
