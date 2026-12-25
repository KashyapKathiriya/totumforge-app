import { ToolError, type EngineFile, type FileItem, type RunTool } from "../../core/contract";
import { makeCanvas, openImage } from "../../core/image";
import { paint, pictureOutput, saveFormat } from "../../core/picture";
import { count } from "../../core/text";
import { packFiles } from "../../core/zip";
import { markPositions } from "./place";

export const run: RunTool = async (inputs, options, { signal, progress }) => {
  const files = [...(inputs.files as FileItem[])];
  const useLogo = options.kind === "logo";
  if (useLogo && files.length < 2)
    throw new ToolError("invalid_input", "A logo mark needs the logo and at least one picture.", {
      fix: "Put the logo first in the list, then add pictures.",
    });
  const text = String(options.text).trim();
  if (!useLogo && !text) throw new ToolError("invalid_input", "The watermark has no words.", { fix: "Type the words to add." });
  const logo = useLogo ? await openImage(files.shift()!) : null;

  const results: EngineFile[] = [];
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    progress(i / files.length, file.name);
    const image = await openImage(file);
    const from = { width: image.width, height: image.height };
    const format = await saveFormat(file, "same");
    const [canvas, context] = makeCanvas(from.width, from.height, file.name);
    if (format === "jpeg") paint(context, "#ffffff");
    context.drawImage(image, 0, 0);
    image.close();

    const wanted = Math.max(1, (from.width * Number(options.size)) / 100);
    const font = (px: number) => `bold ${px}px sans-serif`;
    let mark = { width: wanted, height: logo ? (wanted * logo.height) / logo.width : 0 };
    let px = 0;
    if (!logo) {
      context.font = font(100);
      px = Math.max(8, (100 * wanted) / context.measureText(text).width);
      context.font = font(px);
      mark = { width: context.measureText(text).width, height: px };
    }
    context.globalAlpha = Number(options.opacity) / 100;
    context.textBaseline = "middle";
    context.fillStyle = String(options.color);
    const margin = Math.round((Math.min(from.width, from.height) * Number(options.margin)) / 100);
    for (const { x, y } of markPositions(from, mark, String(options.position), margin)) {
      if (logo) context.drawImage(logo, x, y, mark.width, mark.height);
      else context.fillText(text, x, y + mark.height / 2);
    }
    const output = await pictureOutput(file, canvas, format, "-marked", from);
    results.push(output.file);
  }
  logo?.close();
  return packFiles(results, "watermarked", [`${count(results.length, "picture")} marked`]);
};
