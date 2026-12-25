import { hexOf, requireColor } from "../../core/color-input";
import { ToolError, type OptionValues, type RunTool } from "../../core/contract";
import { svgOutput } from "../../core/svg-doc";
import { count, textOutput } from "../../core/text";

interface Shadow {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
  alpha: number;
  inset: boolean;
}

const shadow = (x: number, y: number, blur: number, spread: number, alpha: number, color = "#0f172a", inset = false): Shadow => ({
  x,
  y,
  blur,
  spread,
  color,
  alpha,
  inset,
});
const PRESETS: Record<string, Shadow[]> = {
  soft: [shadow(0, 1, 2, 0, 0.06), shadow(0, 4, 8, -2, 0.08), shadow(0, 16, 32, -8, 0.12)],
  crisp: [shadow(0, 1, 1, 0, 0.2), shadow(0, 2, 4, -1, 0.16)],
  floating: [shadow(0, 24, 48, -12, 0.28), shadow(0, 8, 16, -8, 0.16)],
  hard: [shadow(6, 6, 0, 0, 1)],
  pressed: [shadow(0, 2, 6, 0, 0.24, "#0f172a", true)],
  glow: [shadow(0, 0, 12, 2, 0.55, "#6b4eff"), shadow(0, 0, 32, 4, 0.35, "#6b4eff")],
};

/** "x y blur spread color [opacity%] [inset]", one layer on each line or between semicolons. */
function extraLayers(text: string): Shadow[] {
  return text
    .split(/[\n;]+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const inset = /(^|\s)inset(\s|$)/i.test(line);
      const words = line.replace(/(^|\s)inset(?=\s|$)/i, " ").trim();
      const numbers = /^((?:-?\d+(?:\.\d+)?(?:px)?\s+){2,4})(.+)$/.exec(words);
      if (!numbers)
        throw new ToolError("invalid_input", `“${line.slice(0, 40)}” is not a shadow layer.`, { fix: "Write it like 0 8 24 -4 #00000033." });
      const [x, y, blur = 0, spread = 0] = numbers[1].trim().split(/\s+/).map(parseFloat);
      const color = requireColor(numbers[2]);
      return { x, y, blur: Math.max(0, blur), spread, color: hexOf(color.rgb), alpha: color.alpha, inset };
    });
}

function layersFor(options: OptionValues): Shadow[] {
  if (options.preset !== "custom") return [...PRESETS[String(options.preset)], ...extraLayers(String(options.extra))];
  const color = requireColor(String(options.color));
  const total = Number(options.layers);
  // Each nearer layer is half the size of the one below, which looks like real light.
  const made = Array.from({ length: total }, (_, i) => {
    const size = 1 / 2 ** (total - 1 - i);
    const round = (n: number) => Math.round(n * size * 10) / 10;
    return shadow(
      round(Number(options.x)),
      round(Number(options.y)),
      round(Number(options.blur)),
      round(Number(options.spread)),
      Number(options.opacity) / 100,
      hexOf(color.rgb),
      Boolean(options.inset),
    );
  });
  return [...made, ...extraLayers(String(options.extra))];
}

const px = (n: number) => (n === 0 ? "0" : `${n}px`);
const colorText = ({ color, alpha }: Shadow) => (alpha >= 1 ? color : hexOf(requireColor(color).rgb, alpha));
const cssLayer = (s: Shadow) => `${s.inset ? "inset " : ""}${px(s.x)} ${px(s.y)} ${px(s.blur)} ${px(s.spread)} ${colorText(s)}`;

/** Draws what box-shadow draws: a shifted, grown and blurred copy of the box. */
function preview(layers: Shadow[], radius: number) {
  const [left, top, width, height] = [100, 80, 240, 140];
  const rounded = (x: number, y: number, w: number, h: number, r: number, extra: string) =>
    `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" rx="${Math.max(0, r)}" ${extra}/>`;
  const blurs = layers.map(
    (s, i) => `<filter id="b${i}" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="${s.blur / 2}"/></filter>`,
  );
  const outer: string[] = [];
  const inner: string[] = [];
  // The first layer in CSS lies on top, so it is drawn last.
  [...layers.keys()].reverse().forEach((i) => {
    const s = layers[i];
    const paint = `fill="${s.color}" fill-opacity="${s.alpha}"`;
    if (!s.inset) {
      const grown = rounded(
        left + s.x - s.spread,
        top + s.y - s.spread,
        width + 2 * s.spread,
        height + 2 * s.spread,
        radius ? radius + s.spread : 0,
        paint,
      );
      outer.push(`<g filter="url(#b${i})">${grown}</g>`);
    } else {
      // A large frame with a hole in it, seen only inside the box.
      const hole = rounded(
        left + s.x + s.spread,
        top + s.y + s.spread,
        width - 2 * s.spread,
        height - 2 * s.spread,
        radius - s.spread,
        `fill="#000"`,
      );
      inner.push(
        `<mask id="m${i}" maskUnits="userSpaceOnUse" x="-400" y="-400" width="1240" height="1100"><rect x="-400" y="-400" width="1240" height="1100" fill="#fff"/>${hole}</mask><g filter="url(#b${i})"><rect x="-200" y="-200" width="840" height="700" ${paint} mask="url(#m${i})"/></g>`,
      );
    }
  });
  const box = rounded(left, top, width, height, radius, `fill="#fff"`);
  return `<defs>${blurs.join("")}<clipPath id="c">${rounded(left, top, width, height, radius, "")}</clipPath></defs><rect width="440" height="300" fill="#f4f4f6"/>${outer.join("")}${box}<g clip-path="url(#c)">${inner.join("")}</g>`;
}

export const run: RunTool = (_, options) => {
  const layers = layersFor(options);
  if (layers.length > 12) throw new ToolError("too_large", "That is more than 12 layers.", { fix: "Use fewer layers." });
  const facts = [count(layers.length, "layer")];
  if (options.output === "svg") return svgOutput("shadow.svg", 440, 300, preview(layers, Number(options.radius)), facts);
  const value = layers.map(cssLayer);
  if (options.output === "tailwind") {
    const joined = value.join(",").replace(/ /g, "_");
    return textOutput(`shadow-[${joined}]\n\n/* Or as a theme value */\n@theme {\n  --shadow-custom: ${value.join(", ")};\n}`, facts);
  }
  return textOutput(`box-shadow: ${value.join(",\n  ")};`, facts);
};
