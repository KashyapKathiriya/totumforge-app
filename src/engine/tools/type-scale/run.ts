import { ToolError, type RunTool } from "../../core/contract";
import { escapeXml, svgOutput } from "../../core/svg-doc";
import { count, textOutput } from "../../core/text";

const NAMES = ["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "4xl", "5xl", "6xl", "7xl", "8xl", "9xl"];
const round = (n: number) => Number(n.toFixed(4));

function ratioOf(choice: string, custom: string): number {
  const ratio = Number(choice === "custom" ? custom : choice);
  if (!(ratio > 1 && ratio <= 3))
    throw new ToolError("invalid_input", "The ratio must be above 1 and at most 3.", { fix: "Write a number such as 1.2." });
  return ratio;
}

export const run: RunTool = (_, options) => {
  const ratio = ratioOf(String(options.ratio), String(options.custom));
  const root = 16;
  const base = Number(options.base);
  const [below, above] = [Number(options.below), Number(options.above)];
  const fluid = Boolean(options.fluid);
  const [narrow, wide] = [Number(options.narrow), Number(options.wide)];
  if (fluid && wide <= narrow)
    throw new ToolError("invalid_input", "The wide screen must be wider than the narrow one.", { fix: "Raise the widest width." });
  const largeRatio = fluid ? ratioOf(String(options.wideRatio), String(options.custom)) : ratio;

  const steps = Array.from({ length: below + above + 1 }, (_unused, i) => {
    const step = i - below;
    const small = base * ratio ** step;
    const large = fluid ? Number(options.wideBase) * largeRatio ** step : small;
    const index = step + 2;
    const name = index < 0 ? `${1 - index}xs`.replace(/^1xs$/, "xs") : (NAMES[index] ?? `${index - 3}xl`);
    let value = `${round(small / root)}rem`;
    if (fluid && Math.abs(large - small) > 0.001) {
      // A straight line from (narrow, small) to (wide, large), held between the two.
      const slope = (large - small) / (wide - narrow);
      const start = (small - slope * narrow) / root;
      const [low, high] = [small, large].sort((a, b) => a - b);
      const part = `${round(slope * 100)}vw`;
      value = `clamp(${round(low / root)}rem, ${round(start)}rem ${slope < 0 ? "-" : "+"} ${part.replace("-", "")}, ${round(high / root)}rem)`;
    }
    return { name, value, small, large };
  });
  const facts = [count(steps.length, "size"), fluid ? `${narrow} to ${wide} px` : "Fixed sizes"];

  if (options.output === "svg") {
    const sample = String(options.text).trim().slice(0, 60) || "Measure twice";
    let y = 0;
    const lines = [...steps].reverse().map(({ name, large }) => {
      y += large * 1.35;
      return `<text x="16" y="${y.toFixed(1)}" font-size="${large.toFixed(2)}">${escapeXml(sample)} <tspan font-size="11" fill="#777">${name} ${large.toFixed(1)}px</tspan></text>`;
    });
    return svgOutput(
      "type-scale.svg",
      900,
      Math.ceil(y + 24),
      `<rect width="100%" height="100%" fill="#fff"/><g font-family="system-ui, sans-serif" fill="#111">${lines.join("")}</g>`,
      facts,
    );
  }
  const list = [...steps].reverse();
  if (options.output === "tailwind") return textOutput(`@theme {\n${list.map((s) => `  --text-${s.name}: ${s.value};`).join("\n")}\n}`, facts);
  if (options.output === "json")
    return textOutput(
      JSON.stringify({ "font-size": Object.fromEntries(steps.map((s) => [s.name, { $type: "dimension", $value: s.value }])) }, null, 2),
      facts,
      "json",
    );
  return textOutput(`:root {\n${list.map((s) => `  --text-${s.name}: ${s.value};`).join("\n")}\n}`, facts);
};
