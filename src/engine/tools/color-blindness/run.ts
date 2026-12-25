import { distance } from "../../core/color";
import { hexOf, requireColor, splitColors } from "../../core/color-input";
import { ToolError, type EngineFile, type RunTool } from "../../core/contract";
import { baseName, safeName } from "../../core/files";
import { encodeImage, makeCanvas, openImage } from "../../core/image";
import { escapeXml, svgOutput } from "../../core/svg-doc";
import { count } from "../../core/text";
import { simulate, simulateColor, TYPES } from "./simulate";

const LABEL = 36;

async function picture(file: EngineFile, types: typeof TYPES, strength: number, signal: AbortSignal) {
  const image = await openImage(file);
  // Side by side copies get large quickly, so each is at most 900 pixels on a side.
  const factor = Math.min(1, 900 / Math.max(image.width, image.height));
  const [width, height] = [Math.max(1, Math.round(image.width * factor)), Math.max(1, Math.round(image.height * factor))];
  const [, source] = makeCanvas(width, height, file.name);
  source.drawImage(image, 0, 0, width, height);
  image.close();
  const original = source.getImageData(0, 0, width, height);
  const panels = [{ label: "Original", pixels: original.data }];
  for (const { id, label } of types) {
    signal.throwIfAborted();
    panels.push({ label, pixels: simulate(original.data, id, strength) });
  }
  const columns = panels.length > 2 ? Math.ceil(panels.length / 2) : 2;
  const rows = Math.ceil(panels.length / columns);
  const [canvas, context] = makeCanvas(columns * width, rows * (height + LABEL), file.name);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = "18px sans-serif";
  panels.forEach(({ label, pixels }, i) => {
    const [x, y] = [(i % columns) * width, Math.floor(i / columns) * (height + LABEL)];
    context.putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), x, y + LABEL);
    context.fillStyle = "#111";
    context.fillText(label, x + 8, y + 24, width - 16);
  });
  const blob = await encodeImage(canvas, "png", 100);
  return {
    kind: "file" as const,
    file: { name: `${safeName(baseName(file.name))}-color-vision.png`, blob, type: "image/png" },
    facts: [count(types.length, "simulation"), `${canvas.width} × ${canvas.height} pixels`],
  };
}

export const run: RunTool = async (inputs, options, { signal }) => {
  const types = options.type === "all" ? TYPES : TYPES.filter((type) => type.id === options.type);
  const strength = Number(options.strength) / 100;
  if (typeof inputs.colors === "object") return picture(inputs.colors as EngineFile, types, strength, signal);

  const colors = splitColors(String(inputs.colors ?? "")).map((text) => hexOf(requireColor(text).rgb));
  if (!colors.length) throw new ToolError("invalid_input", "There are no colors yet.", { fix: "Write one color on each line, or open a picture." });
  if (colors.length > 24) throw new ToolError("too_large", "That is more than 24 colors.", { fix: "Compare up to 24 at a time." });

  const rows = [{ label: "Original", values: colors }];
  const confused: string[] = [];
  for (const { id, label } of types) {
    const values = colors.map((hex) => hexOf(simulateColor(requireColor(hex).rgb, id, strength)));
    rows.push({ label, values });
    for (let a = 0; a < colors.length; a++)
      for (let b = a + 1; b < colors.length; b++) {
        const apart = distance(requireColor(colors[a]).rgb, requireColor(colors[b]).rgb);
        const seen = distance(requireColor(values[a]).rgb, requireColor(values[b]).rgb);
        if (apart >= 0.1 && seen < 0.07) confused.push(`${colors[a]} and ${colors[b]}: ${label.split(" ")[0]}`);
      }
  }
  const [swatch, left] = [90, 200];
  const body = rows
    .map(({ label, values }, row) => {
      const y = row * (swatch + 10);
      const cells = values
        .map((hex, i) => {
          const x = left + i * swatch;
          return `<rect x="${x}" y="${y}" width="${swatch - 4}" height="${swatch - 20}" fill="${hex}"/><text x="${x}" y="${y + swatch - 6}">${hex}</text>`;
        })
        .join("");
      return `<text x="4" y="${y + 40}">${escapeXml(label)}</text>${cells}`;
    })
    .join("");
  const facts = [count(colors.length, "color"), confused.length ? `Hard to tell apart: ${confused.slice(0, 4).join("; ")}` : "No pair gets confused"];
  return svgOutput(
    "color-vision.svg",
    left + colors.length * swatch,
    rows.length * (swatch + 10),
    `<rect width="100%" height="100%" fill="#fff"/><g font-family="sans-serif" font-size="12" fill="#111">${body}</g>`,
    facts,
  );
};
