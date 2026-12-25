import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { makeCanvas, openImage } from "../../core/image";
import { paint, pictureOutput, saveFormat } from "../../core/picture";
import { parseBoxes, wrapLines } from "./text";

const FONTS: Record<string, string> = {
  impact: 'Impact, "Haettenschweiler", "Arial Narrow Bold", "Oswald", sans-serif-condensed, sans-serif',
  sans: "Arial, Helvetica, sans-serif",
  serif: "Georgia, serif",
  mono: "ui-monospace, monospace",
};

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const upper = (text: string) => (options.upper ? text.toLocaleUpperCase() : text);
  const top = upper(String(options.top).trim());
  const bottom = upper(String(options.bottom).trim());
  const boxes = parseBoxes(String(options.boxes)).map((b) => ({ ...b, text: upper(b.text) }));
  if (!top && !bottom && !boxes.length)
    throw new ToolError("invalid_input", "There is no text.", { fix: "Type top text, bottom text or a text box." });
  if (top.length + bottom.length > 1000) throw new ToolError("too_large", "That is too much text.", { fix: "Use up to 1000 characters." });

  const image = await openImage(file);
  signal.throwIfAborted();
  const from = { width: image.width, height: image.height };
  const format = await saveFormat(file, "same");
  const [canvas, c] = makeCanvas(from.width, from.height, file.name);
  if (format === "jpeg") paint(c, "#ffffff");
  c.drawImage(image, 0, 0);
  image.close();

  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  c.fillStyle = String(options.color);
  c.strokeStyle = String(options.outlineColor);
  const margin = from.height * 0.03;
  const draw = (text: string, x: number, y: number, anchor: "top" | "middle" | "bottom", widest: number) => {
    let size = Math.max(8, (from.width * Number(options.size)) / 100);
    let lines: string[] = [];
    // Shrinks until the block is narrow and low enough.
    for (; ; size *= 0.92) {
      c.font = `bold ${size}px ${FONTS[String(options.font)]}`;
      const measure = (line: string) => c.measureText(line).width;
      lines = wrapLines(text, widest, measure);
      if (size <= 8 || (lines.every((line) => measure(line) <= widest) && lines.length * size * 1.1 <= from.height * 0.4)) break;
    }
    const height = lines.length * size * 1.1;
    const first = (anchor === "top" ? y : anchor === "bottom" ? y - height : y - height / 2) + size * 0.55;
    c.lineWidth = (size * Number(options.outline)) / 50;
    lines.forEach((line, i) => {
      if (c.lineWidth && Number(options.outline)) c.strokeText(line, x, first + i * size * 1.1);
      c.fillText(line, x, first + i * size * 1.1);
    });
  };
  if (top) draw(top, from.width / 2, margin, "top", from.width * 0.94);
  if (bottom) draw(bottom, from.width / 2, from.height - margin, "bottom", from.width * 0.94);
  for (const box of boxes) {
    const x = (from.width * box.x) / 100;
    draw(box.text, x, (from.height * box.y) / 100, "middle", Math.max(from.width * 0.2, 2 * Math.min(x, from.width - x)));
  }
  return pictureOutput(file, canvas, format, "-meme", from);
};
