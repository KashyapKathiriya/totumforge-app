import { ToolError, type RunTool } from "../../core/contract";
import { formatBytes } from "../../core/files";
import { encodeImage, makeCanvas } from "../../core/image";
import { textOutput } from "../../core/text";
import { patternCss, patternSvg, tile, type Style } from "./pattern";

async function png(style: Style, width: number, height: number) {
  if (typeof OffscreenCanvas !== "function")
    throw new ToolError("browser_unsupported", "This browser cannot draw a PNG in the background.", { fix: "Save as SVG." });
  const [canvas, context] = makeCanvas(width, height, "The pattern");
  context.fillStyle = style.background;
  context.fillRect(0, 0, width, height);
  const { side, shapes, turn } = tile(style);
  const [stamp, pen] = makeCanvas(side, side, "The tile");
  pen.fillStyle = style.color;
  for (const shape of shapes) {
    if ("circle" in shape) {
      pen.beginPath();
      pen.arc(...shape.circle, 0, 2 * Math.PI);
      pen.fill();
    } else {
      pen.globalAlpha = shape.opacity ?? 1;
      pen.fillRect(...shape.rect);
    }
  }
  const fill = context.createPattern(stamp, "repeat")!;
  if (turn) fill.setTransform(new DOMMatrix().rotate(turn));
  context.fillStyle = fill;
  context.fillRect(0, 0, width, height);
  return encodeImage(canvas, "png", 100);
}

export const run: RunTool = async (_, options) => {
  const style: Style = {
    kind: String(options.pattern),
    size: Number(options.size),
    weight: Number(options.weight),
    color: String(options.color),
    background: String(options.background),
    seed: Number(options.seed),
  };
  if (options.output === "css") return textOutput(patternCss(style), [`${style.kind} in CSS`]);
  const [width, height] = [Number(options.width), Number(options.height)];
  const type = options.output === "png" ? "image/png" : "image/svg+xml";
  const blob = options.output === "png" ? await png(style, width, height) : new Blob([patternSvg(style, width, height)], { type });
  return {
    kind: "file",
    file: { name: `${style.kind}-pattern.${options.output}`, blob, type },
    facts: [`${width} × ${height}`, formatBytes(blob.size)],
  };
};
