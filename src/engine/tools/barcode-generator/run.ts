import { toCanvas, toSVG, type RenderOptions } from "bwip-js/browser";
import { ToolError, type EngineFile, type RunTool } from "../../core/contract";
import { safeName } from "../../core/files";
import { encodeImage } from "../../core/image";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";
import { prepare, TYPES } from "./codes";

const MAX_LINES = 500;

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const lines = String(inputs.text ?? "")
    .split(/\r?\n/)
    .map((value, i) => ({ value: value.trim(), line: i + 1 }))
    .filter(({ value }) => value);
  if (!lines.length) throw new ToolError("invalid_input", "There is nothing to encode.", { fix: "Type a number or text, one code per line." });
  if (lines.length > MAX_LINES)
    throw new ToolError("too_large", `${lines.length.toLocaleString("en")} lines are too many.`, { fix: `Make up to ${MAX_LINES} at a time.` });
  const type = String(options.type);
  const { bcid, square } = TYPES[type];
  const format = String(options.format);
  const parts: EngineFile[] = [];
  const used = new Set<string>();
  const facts: string[] = [];
  for (const [i, { value, line }] of lines.entries()) {
    signal.throwIfAborted();
    progress(i / lines.length, "Drawing");
    const { text, added } = prepare(type, value, line);
    if (added !== undefined && lines.length === 1) facts.push(`Check digit ${added} added`);
    const settings: RenderOptions = {
      bcid,
      text,
      scale: Number(options.scale),
      // Scanners need an empty margin, which is widest for line barcodes: 11 bars' width.
      paddingwidth: square ? 2 : 11,
      paddingheight: square ? 2 : 4,
      backgroundcolor: "ffffff",
      ...(square ? {} : { height: Number(options.height), includetext: Boolean(options.label) }),
      // EAN and UPC place their digits in fixed positions of their own.
      ...(square || /^(ean|upc)/.test(type) ? {} : { textxalign: "center" as const }),
    };
    let blob: Blob;
    try {
      if (format === "svg") {
        // Without a size of its own, the drawing shows tiny or at a random size.
        const svg = toSVG(settings).replace(/^<svg viewBox="0 0 (\S+) (\S+)"/, '<svg width="$1" height="$2" viewBox="0 0 $1 $2"');
        blob = new Blob([svg], { type: "image/svg+xml" });
      } else {
        if (typeof OffscreenCanvas !== "function")
          throw new ToolError("browser_unsupported", "This browser cannot draw a PNG in the background.", { fix: "Save as SVG." });
        const canvas = new OffscreenCanvas(1, 1);
        toCanvas(canvas, settings);
        blob = await encodeImage(canvas, "png", 100);
      }
    } catch (error) {
      if (error instanceof ToolError) throw error;
      throw new ToolError("invalid_input", `Line ${line}: this cannot be made into a ${type} barcode.`, {
        fix: "Check the characters and the length.",
        details: error instanceof Error ? error.message : String(error),
      });
    }
    const base = safeName(`${type}-${text.slice(0, 40)}`);
    let name = `${base}.${format}`;
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base}-${n}.${format}`;
    used.add(name.toLowerCase());
    parts.push({ name, blob, type: blob.type });
  }
  return packFiles(parts, "barcodes", [count(parts.length, "barcode"), ...facts]);
};
