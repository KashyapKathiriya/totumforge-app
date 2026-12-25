/** Reads the colors people usually type, for tools that take colors. */
import { fromHex, fromHsl, fromLab, fromOklab, fromPolar, intoRange, toHex, type Color, type Three } from "./color";
import { ToolError } from "./contract";

const NAMED: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  green: "#008000",
  blue: "#0000ff",
  yellow: "#ffff00",
  orange: "#ffa500",
  purple: "#800080",
  pink: "#ffc0cb",
  gray: "#808080",
  grey: "#808080",
  silver: "#c0c0c0",
  teal: "#008080",
  navy: "#000080",
  maroon: "#800000",
  olive: "#808000",
  lime: "#00ff00",
  aqua: "#00ffff",
  cyan: "#00ffff",
  magenta: "#ff00ff",
  fuchsia: "#ff00ff",
  brown: "#a52a2a",
  gold: "#ffd700",
  coral: "#ff7f50",
  crimson: "#dc143c",
  indigo: "#4b0082",
  violet: "#ee82ee",
  salmon: "#fa8072",
  khaki: "#f0e68c",
  turquoise: "#40e0d0",
  tomato: "#ff6347",
  orchid: "#da70d6",
  plum: "#dda0dd",
  beige: "#f5f5dc",
  ivory: "#fffff0",
};
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** One color as HEX, rgb(), hsl(), lab(), lch(), oklab(), oklch() or a common name. */
export function parseColor(text: string): Color | null {
  const value = text.trim().toLowerCase().replace(/;$/, "");
  if (value === "transparent") return { rgb: [0, 0, 0], alpha: 0 };
  if (Object.hasOwn(NAMED, value)) return fromHex(NAMED[value]);
  if (/^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(value)) return fromHex(value);
  const [, space, inside] = /^(rgb|hsl|lab|lch|oklab|oklch)a?\(([^()]*)\)$/.exec(value) ?? [];
  if (!inside) return null;
  const parts = inside.split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.length > 4) return null;
  const read = (part: string | undefined, whole: number) => {
    if (part === "none") return 0;
    const found = /^([+-]?(?:\d+\.?\d*|\.\d+))(%|deg)?$/.exec(part ?? "");
    return found ? (found[2] === "%" ? (Number(found[1]) * whole) / 100 : Number(found[1])) : NaN;
  };
  const wholes: Record<string, Three> = {
    rgb: [255, 255, 255],
    hsl: [360, 100, 100],
    lab: [100, 125, 125],
    lch: [100, 150, 360],
    oklab: [1, 0.4, 0.4],
    oklch: [1, 0.4, 360],
  };
  const [a, b, c] = wholes[space].map((whole, i) => read(parts[i], whole));
  const alpha = parts[3] === undefined ? 1 : clamp(read(parts[3], 1));
  if ([a, b, c, alpha].some(Number.isNaN)) return null;
  let rgb: Three;
  if (space === "rgb") rgb = [clamp(a / 255), clamp(b / 255), clamp(c / 255)];
  else if (space === "hsl") rgb = fromHsl([((a % 360) + 360) % 360, clamp(b / 100), clamp(c / 100)]);
  else if (space === "lab") rgb = fromLab([a, b, c]);
  else if (space === "lch") rgb = fromLab(fromPolar([a, b, c]));
  else if (space === "oklab") rgb = fromOklab([a, b, c]);
  else rgb = fromOklab(fromPolar([a, b, c]));
  return { rgb: intoRange(rgb), alpha };
}

export function requireColor(text: string): Color {
  const color = parseColor(text);
  if (!color)
    throw new ToolError("invalid_input", `“${text.trim().slice(0, 40)}” is not a color.`, {
      fix: "Write it like #6b4eff, rgb(107 78 255), hsl(250 100% 65%) or teal.",
    });
  return color;
}

/** Colors split at new lines, semicolons and commas that are not inside brackets. */
export const splitColors = (text: string) =>
  text
    .split(/[\n;]+|,(?![^(]*\))/)
    .map((part) => part.trim())
    .filter(Boolean);

export const hexOf = (rgb: Three, alpha = 1) => toHex({ rgb: rgb.map(clamp) as Three, alpha });
