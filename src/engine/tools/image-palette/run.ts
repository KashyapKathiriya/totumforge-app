import { hexOf } from "../../core/color-input";
import { ToolError, type FileItem, type RunTool } from "../../core/contract";
import { makeCanvas, openImage } from "../../core/image";
import { count, textOutput } from "../../core/text";
import { dominantColors } from "./quantize";

export const run: RunTool = async (inputs, options, { signal }) => {
  const [file] = inputs.files as FileItem[];
  const image = await openImage(file);
  signal.throwIfAborted();
  // A small copy has the same colors and is much quicker to count.
  const factor = Math.min(1, 320 / Math.max(image.width, image.height));
  const [width, height] = [Math.max(1, Math.round(image.width * factor)), Math.max(1, Math.round(image.height * factor))];
  const [, context] = makeCanvas(width, height, file.name);
  context.drawImage(image, 0, 0, width, height);
  image.close();
  const swatches = dominantColors(context.getImageData(0, 0, width, height).data, Number(options.count));
  if (!swatches.length) throw new ToolError("invalid_input", `${file.name} is fully see-through.`, { fix: "Choose a picture with visible colors." });

  const colors = swatches.map((s, i) => ({ name: `image-${i + 1}`, hex: hexOf(s.rgb), percent: Number((s.share * 100).toFixed(1)) }));
  const facts = [count(colors.length, "color"), `${colors[0].hex} covers ${colors[0].percent}%`];
  if (options.export === "css") return textOutput(`:root {\n${colors.map((c) => `  --${c.name}: ${c.hex};`).join("\n")}\n}`, facts);
  if (options.export === "tailwind") return textOutput(`@theme {\n${colors.map((c) => `  --color-${c.name}: ${c.hex};`).join("\n")}\n}`, facts);
  if (options.export === "json")
    return textOutput(JSON.stringify(Object.fromEntries(colors.map((c) => [c.name, { $type: "color", $value: c.hex }])), null, 2), facts, "json");
  return textOutput(colors.map((c) => `${c.hex}  ${c.percent}%`).join("\n"), facts);
};
