import { ToolError, type RunTool } from "../../core/contract";
import {
  contrast,
  distance,
  fromHex,
  fromHsl,
  fromLab,
  fromOklab,
  fromPolar,
  intoRange,
  isInRange,
  toHex,
  toHsl,
  toLab,
  toOklab,
  toPolar,
  type Color,
  type Three,
} from "../../core/color";
import { NAMES } from "./names";

/** Reads "50%", "0.5", "120deg", "0.3turn" or "none". A percentage is a share of `whole`. */
function number(text: string, whole: number): number {
  if (text === "none") return 0;
  const [, value, unit] = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%|deg|rad|grad|turn)?$/.exec(text) ?? [];
  if (value === undefined) return NaN;
  if (unit === "%") return (Number(value) * whole) / 100;
  const scale = { deg: 1, rad: 180 / Math.PI, grad: 0.9, turn: 360 }[unit] ?? 1;
  return Number(value) * scale;
}
const share = (n: number) => Math.min(1, Math.max(0, n));
const hue = (n: number) => ((n % 360) + 360) % 360;

/** What a full percentage means for each part, and how to get red, green and blue from the parts. */
const SPACES: Record<string, { whole: Three; read: (parts: Three) => Three }> = {
  rgb: { whole: [255, 255, 255], read: (parts) => parts.map((n) => share(n / 255)) as Three },
  hsl: { whole: [360, 100, 100], read: ([h, s, l]) => fromHsl([hue(h), share(s / 100), share(l / 100)]) },
  hwb: {
    whole: [360, 100, 100],
    read: ([h, w, b]) => {
      const [white, black] = [share(w / 100), share(b / 100)];
      const sum = white + black;
      return sum >= 1 ? [white / sum, white / sum, white / sum] : (fromHsl([hue(h), 1, 0.5]).map((n) => n * (1 - sum) + white) as Three);
    },
  },
  lab: { whole: [100, 125, 125], read: fromLab },
  lch: { whole: [100, 150, 360], read: (parts) => fromLab(fromPolar(parts)) },
  oklab: { whole: [1, 0.4, 0.4], read: fromOklab },
  oklch: { whole: [1, 0.4, 360], read: (parts) => fromOklab(fromPolar(parts)) },
};

function parse(text: string): Color | null {
  const value = text.trim().toLowerCase().replace(/;$/, "");
  const name = NAMES.get(value.replace(/[\s-]/g, "").replace("grey", "gray"));
  if (name) return fromHex(name);
  if (/^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(value)) return fromHex(value);
  const [, space, inside] = /^([a-z]+?)a?\(([^()]*)\)$/.exec(value) ?? [];
  if (!inside) return null;
  const parts = inside.split(/[\s,/]+/).filter(Boolean);
  if (space === "cmyk" && parts.length === 4) {
    const [c, m, y, k] = parts.map((part) => share(number(part, 100) / 100));
    const rgb = [c, m, y].map((ink) => (1 - ink) * (1 - k)) as Three;
    return rgb.some(Number.isNaN) ? null : { rgb, alpha: 1 };
  }
  const known = Object.hasOwn(SPACES, space) ? SPACES[space] : null;
  if (!known || parts.length < 3 || parts.length > 4) return null;
  const rgb = known.read(known.whole.map((whole, i) => number(parts[i], whole)) as Three);
  const alpha = share(parts[3] === undefined ? 1 : number(parts[3], 1));
  return [...rgb, alpha].some(Number.isNaN) ? null : { rgb, alpha };
}

const round = (n: number, digits: number) => String(Number(n.toFixed(digits)) + 0);

export const run: RunTool = (inputs) => {
  const text = String(inputs.color ?? "");
  const color = parse(text);
  if (!color)
    throw new ToolError("invalid_input", `“${text.trim().slice(0, 60)}” is not a color.`, {
      fix: "Write it like #6b4eff, rgb(107 78 255), hsl(250 100% 65%) or teal.",
    });
  const { alpha } = color;
  const inRange = isInRange(color.rgb);
  const rgb = intoRange(color.rgb);
  const end = alpha < 1 ? ` / ${round(alpha, 3)}` : "";
  const list = (name: string, parts: string[]) => `${name}(${parts.join(" ")}${end})`;
  const percent = (n: number) => `${round(n * 100, 1)}%`;

  const [h, s, l] = toHsl(rgb);
  const [low, high] = [Math.min(...rgb), Math.max(...rgb)];
  // These spaces can hold colors that a normal screen cannot, so they keep the exact one.
  const lab = toLab(color.rgb);
  const lch = toPolar(lab, 0.02);
  const oklab = toOklab(color.rgb);
  const oklch = toPolar(oklab, 0.0002);
  const inks = rgb.map((n) => (high ? (high - n) / high : 0));

  const [[name, far]] = [...NAMES].map(([name, hex]) => [name, distance(fromHex(hex).rgb, rgb)] as const).sort((a, b) => a[1] - b[1]);
  const onWhite = contrast(rgb, [1, 1, 1]);
  const onBlack = contrast(rgb, [0, 0, 0]);
  return {
    kind: "record",
    swatch: toHex({ rgb, alpha }),
    rows: [
      { label: "HEX", value: toHex({ rgb, alpha }) },
      {
        label: "RGB",
        value: list(
          "rgb",
          rgb.map((n) => String(Math.round(n * 255))),
        ),
      },
      { label: "HSL", value: list("hsl", [round(h, 1), percent(s), percent(l)]) },
      { label: "HWB", value: list("hwb", [round(h, 1), percent(low), percent(1 - high)]) },
      { label: "OKLCH", value: list("oklch", [round(oklch[0], 4), round(oklch[1], 4), round(oklch[2], 2)]) },
      {
        label: "OKLab",
        value: list(
          "oklab",
          oklab.map((n) => round(n, 4)),
        ),
      },
      {
        label: "LCH",
        value: list(
          "lch",
          lch.map((n) => round(n, 2)),
        ),
      },
      {
        label: "Lab",
        value: list(
          "lab",
          lab.map((n) => round(n, 2)),
        ),
      },
      { label: "CMYK", value: `cmyk(${[...inks, 1 - high].map((n) => `${Math.round(n * 100)}%`).join(" ")})`, note: "Estimate" },
      { label: far < 0.001 ? "Name" : "Nearest name", value: name },
      { label: "On white", value: ratio(onWhite), note: grade(onWhite) },
      { label: "On black", value: ratio(onBlack), note: grade(onBlack) },
    ],
    facts: inRange ? [`Text on it reads best in ${onWhite > onBlack ? "white" : "black"}`] : ["Outside sRGB, so HEX and RGB show the nearest color"],
  };
};

/** Cuts off rather than rounds, so that 4.499 never shows as 4.50 next to a fail. */
const ratio = (n: number) => `${(Math.floor(n * 100) / 100).toFixed(2)} : 1`;

/** How a pair of colors does in the accessibility rules. */
const grade = (ratio: number) => (ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "Large text only" : "Too faint");
