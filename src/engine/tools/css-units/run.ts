import { ToolError, type OptionValues, type RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

const round = (n: number) => String(Number(n.toFixed(4)) + 0);
const invalid = (text: string) =>
  new ToolError("invalid_input", `“${text.slice(0, 40)}” is not a CSS length this tool reads.`, {
    fix: "Write 24px, 1.5rem, 2em, 5vw, 12pt, 50%, two values such as 16px 24px, or clamp(1rem, 2vw, 2rem).",
  });

/** How many pixels one of each unit is. */
function units(options: OptionValues): Record<string, number> {
  const [root, parent, width, height] = [options.root, options.parent, options.width, options.height].map(Number);
  return {
    px: 1,
    rem: root,
    em: parent,
    "%": parent / 100,
    vw: width / 100,
    vh: height / 100,
    vmin: Math.min(width, height) / 100,
    vmax: Math.max(width, height) / 100,
    pt: 4 / 3,
    pc: 16,
    in: 96,
    cm: 96 / 2.54,
    mm: 96 / 25.4,
  };
}
const LENGTH = /^([+-]?(?:\d+\.?\d*|\.\d+))(px|rem|em|%|vw|vh|vmin|vmax|pt|pc|in|cm|mm)?$/;

/** A length, or a sum such as "1rem + 2vw". */
function pixels(text: string, scale: Record<string, number>): number {
  const parts = text
    .trim()
    .replace(/^calc\((.*)\)$/, "$1")
    .split(/\s+([+-])\s+/);
  let total = 0;
  for (let i = 0; i < parts.length; i += 2) {
    const found = LENGTH.exec(parts[i]);
    if (!found || (!found[2] && Number(found[1]) !== 0 && parts.length > 1)) throw invalid(text);
    // A number with no unit is read as pixels.
    total += (parts[i - 1] === "-" ? -1 : 1) * Number(found[1]) * scale[found[2] ?? "px"];
  }
  return total;
}

export const run: RunTool = (inputs, options) => {
  const text = String(inputs.value ?? "")
    .trim()
    .toLowerCase()
    .replace(/;$/, "");
  if (!text || text.length > 200) throw invalid(text);
  const scale = units(options);
  const rem = (px: number) => `${round(px / scale.rem)}rem`;

  const clamp = /^clamp\(([^,]+),([^,]+),([^,]+)\)$/.exec(text);
  if (clamp) {
    const [low, ideal, high] = clamp.slice(1).map((part) => pixels(part, scale));
    const result = Math.max(low, Math.min(ideal, high));
    return recordOutput(
      [
        ["At this width", `${round(result)}px`],
        ["In rem", rem(result)],
        ["Smallest", `${round(low)}px`],
        ["Preferred", `${round(ideal)}px`],
        ["Largest", `${round(high)}px`],
      ],
      [`Screen ${options.width} × ${options.height}`],
    );
  }
  // "1rem + 2vw" is one length, not two.
  const pair = /\s[+-]\s/.test(text) ? [text] : text.split(/[\s,]+/);
  if (pair.length === 2) {
    const [small, large] = pair.map((part) => pixels(part, scale));
    const [narrow, wide] = [Number(options.narrow), Number(options.wide)];
    if (wide <= narrow)
      throw new ToolError("invalid_input", "The widest width must be larger than the narrowest.", { fix: "Change the two widths." });
    const slope = (large - small) / (wide - narrow);
    const start = small - slope * narrow;
    const [low, high] = [small, large].sort((a, b) => a - b);
    const value = `clamp(${rem(low)}, ${rem(start)} ${slope < 0 ? "-" : "+"} ${round(Math.abs(slope) * 100)}vw, ${rem(high)})`;
    return recordOutput(
      [
        ["Fluid value", value],
        [`At ${narrow}px wide`, `${round(small)}px`],
        [`At ${wide}px wide`, `${round(large)}px`],
      ],
      [slope < 0 ? "Shrinks as the screen grows" : slope ? "Grows with the screen" : "The same at every width"],
    );
  }
  if (pair.length !== 1) throw invalid(text);
  const px = pixels(text, scale);
  return recordOutput(
    ["px", "rem", "em", "%", "vw", "vh", "vmin", "vmax", "pt", "pc", "in", "cm", "mm"].map((unit): [string, string] => [
      unit,
      `${round(px / scale[unit])}${unit}`,
    ]),
    [`Root ${options.root}px`, `Screen ${options.width} × ${options.height}`],
  );
};
