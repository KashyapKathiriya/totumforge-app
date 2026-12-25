import { fromOklab, fromPolar, intoRange, toHsl, fromHsl, toOklab, toPolar, type Three } from "../../core/color";
import { hexOf, requireColor } from "../../core/color-input";
import { ToolError, type OptionValues, type RunTool } from "../../core/contract";
import { encodePng } from "../../core/png-write";
import { svgOutput } from "../../core/svg-doc";
import { count, textOutput } from "../../core/text";

interface Stop {
  rgb: Three;
  alpha: number;
  /** From 0 to 1. */
  at: number;
  /** Mesh only: the point, from 0 to 1. */
  point?: [number, number];
}

const fix = "Write one color on each line, with a place if you like: #6b4eff 40%. For a mesh, two places: teal 20% 30%.";
const bad = (message: string) => new ToolError("invalid_input", message, { fix });

function readStops(text: string, mesh: boolean): Stop[] {
  const lines = text
    .split(/[\n;]+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) throw bad("A gradient needs at least two colors.");
  if (lines.length > 12) throw bad("This tool takes up to 12 colors.");
  const stops = lines.map((line) => {
    const places: number[] = [];
    let color = line.replace(/,$/, "");
    for (let found = /\s+(-?\d+(?:\.\d+)?)%$/.exec(color); found; found = /\s+(-?\d+(?:\.\d+)?)%$/.exec(color)) {
      places.unshift(Number(found[1]) / 100);
      color = color.slice(0, found.index);
    }
    if (places.length > (mesh ? 2 : 1)) throw bad(`“${line.slice(0, 40)}” has too many places.`);
    const { rgb, alpha } = requireColor(color);
    return { rgb, alpha, places };
  });
  if (mesh) {
    // Points without a place go around the picture.
    const spots: [number, number][] = [
      [0.15, 0.2],
      [0.85, 0.15],
      [0.8, 0.85],
      [0.2, 0.8],
      [0.5, 0.5],
      [0.5, 0.05],
      [0.95, 0.5],
      [0.5, 0.95],
      [0.05, 0.5],
      [0.3, 0.45],
      [0.7, 0.4],
      [0.6, 0.7],
    ];
    return stops.map(({ rgb, alpha, places }, i) => ({ rgb, alpha, at: 0, point: places.length === 2 ? [places[0], places[1]] : spots[i] }));
  }
  // The CSS rules: the ends are 0 and 100, gaps are even, and a place never goes backward.
  const at: (number | undefined)[] = stops.map((stop) => stop.places[0]);
  at[0] ??= 0;
  at[at.length - 1] ??= 1;
  let highest = -Infinity;
  for (let i = 0; i < at.length; i++) if (at[i] !== undefined) at[i] = highest = Math.max(highest, at[i]!);
  for (let i = 1; i < at.length; i++) {
    if (at[i] !== undefined) continue;
    let next = i;
    while (at[next] === undefined) next++;
    const step = (at[next]! - at[i - 1]!) / (next - i + 1);
    for (let k = i; k < next; k++) at[k] = at[k - 1]! + step;
  }
  return stops.map(({ rgb, alpha }, i) => ({ rgb, alpha, at: at[i]! }));
}

/** The color between two stops, mixed the way CSS does it, with see-through colors weighted. */
function mix(a: Stop, b: Stop, t: number, space: string, hueWay: string): [number, number, number, number] {
  const alpha = a.alpha + (b.alpha - a.alpha) * t;
  const polar = space === "oklch" || space === "hsl";
  const into = (rgb: Three): Three =>
    space === "oklab" ? toOklab(rgb) : space === "oklch" ? toPolar(toOklab(rgb), 0.0001) : space === "hsl" ? toHsl(rgb) : rgb;
  const x = into(a.rgb);
  const y = into(b.rgb);
  const hueAt: number = space === "hsl" ? 0 : space === "oklch" ? 2 : -1;
  const out = x.map((n, i) => {
    if (polar && i === hueAt) {
      // A gray has no hue, so it takes the other color's.
      const grayA = x[1] < 0.0001;
      const grayB = y[1] < 0.0001;
      const from = grayA ? y[i] : n;
      let turn = (grayB ? from : y[i]) - from;
      if (hueWay === "longer") turn = turn > 0 && turn < 180 ? turn - 360 : turn <= 0 && turn > -180 ? turn + 360 : turn;
      else turn = turn > 180 ? turn - 360 : turn < -180 ? turn + 360 : turn;
      return (from + turn * t + 720) % 360;
    }
    return alpha ? (n * a.alpha * (1 - t) + y[i] * b.alpha * t) / alpha : 0;
  }) as Three;
  const rgb =
    space === "oklab" ? intoRange(fromOklab(out)) : space === "oklch" ? intoRange(fromOklab(fromPolar(out))) : space === "hsl" ? fromHsl(out) : out;
  return [rgb[0], rgb[1], rgb[2], alpha];
}

const TABLE = 1024;
function ramp(stops: Stop[], space: string, hueWay: string) {
  return Array.from({ length: TABLE + 1 }, (_, i) => {
    const t = i / TABLE;
    if (t <= stops[0].at) return mix(stops[0], stops[0], 0, space, "shorter");
    const next = stops.findIndex((stop) => stop.at > t);
    if (next < 0) return mix(stops.at(-1)!, stops.at(-1)!, 0, space, "shorter");
    const [a, b] = [stops[next - 1], stops[next]];
    return mix(a, b, (t - a.at) / (b.at - a.at), space, hueWay);
  });
}

function paint(stops: Stop[], options: OptionValues, width: number, height: number): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4);
  const type = String(options.type);
  const put = (at: number, [r, g, b, a]: number[]) => pixels.set([r * 255, g * 255, b * 255, a * 255].map(Math.round), at);
  if (type === "mesh") {
    // The same layers as the CSS: ellipses that fade out half way to the farthest corner, over the first color.
    const layers = stops.map((s) => {
      const [cx, cy] = [s.point![0] * width, s.point![1] * height];
      return {
        ...s,
        cx,
        cy,
        rx: Math.max(Math.abs(cx), Math.abs(width - cx)) * Math.SQRT2 || 1,
        ry: Math.max(Math.abs(cy), Math.abs(height - cy)) * Math.SQRT2 || 1,
      };
    });
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        let [r, g, b] = stops[0].rgb;
        for (let i = layers.length - 1; i >= 0; i--) {
          const l = layers[i];
          const strength = l.alpha * Math.max(0, 1 - Math.hypot((x + 0.5 - l.cx) / l.rx, (y + 0.5 - l.cy) / l.ry) / 0.6);
          [r, g, b] = [l.rgb[0] * strength + r * (1 - strength), l.rgb[1] * strength + g * (1 - strength), l.rgb[2] * strength + b * (1 - strength)];
        }
        put((y * width + x) * 4, [r, g, b, 1]);
      }
    return pixels;
  }
  const colors = ramp(stops, String(options.space), String(options.hue));
  const angle = (Number(options.angle) * Math.PI) / 180;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const line = Math.abs(width * sin) + Math.abs(height * cos);
  const radius = Math.hypot(width / 2, height / 2);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [dx, dy] = [x + 0.5 - width / 2, y + 0.5 - height / 2];
      let t: number;
      if (type === "linear") t = 0.5 + (dx * sin - dy * cos) / line;
      else if (type === "radial") t = Math.hypot(dx, dy) / radius;
      else t = ((((Math.atan2(dx, -dy) - angle) / (2 * Math.PI)) % 1) + 1) % 1;
      put((y * width + x) * 4, colors[Math.round(Math.min(1, Math.max(0, t)) * TABLE)]);
    }
  return pixels;
}

const percent = (n: number) => `${Number((n * 100).toFixed(2))}%`;
const css = (s: Stop) => hexOf(s.rgb, s.alpha);

export const run: RunTool = (inputs, options) => {
  const type = String(options.type);
  const stops = readStops(String(inputs.colors ?? ""), type === "mesh");
  const [width, height] = [Number(options.width), Number(options.height)];
  const facts = [count(stops.length, "color"), type];

  if (options.output === "png") {
    if (width * height > 4_000_000)
      throw new ToolError("too_large", "The picture is over 4 megapixels.", { fix: "Choose a smaller width or height." });
    const blob = encodePng(width, height, paint(stops, options, width, height));
    return { kind: "file", file: { name: `gradient-${width}x${height}.png`, blob, type: "image/png" }, facts: [...facts, `${width} × ${height}`] };
  }
  if (options.output === "svg") {
    // SVG only blends in sRGB and has no conic gradient, so the colors are sampled and written as many stops.
    if (type === "conic") throw new ToolError("unsupported_format", "SVG has no conic gradient.", { fix: "Choose CSS or PNG." });
    let body: string;
    if (type === "mesh") {
      body =
        `<rect width="100%" height="100%" fill="${hexOf(stops[0].rgb)}"/>` +
        [...stops.keys()]
          .reverse()
          .map((i) => {
            const s = stops[i];
            const [cx, cy] = [s.point![0] * width, s.point![1] * height];
            const [rx, ry] = [Math.max(cx, width - cx) * Math.SQRT2 * 0.6, Math.max(cy, height - cy) * Math.SQRT2 * 0.6];
            return `<radialGradient id="m${i}"><stop offset="0" stop-color="${hexOf(s.rgb)}" stop-opacity="${s.alpha}"/><stop offset="1" stop-color="${hexOf(s.rgb)}" stop-opacity="0"/></radialGradient><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#m${i})"/>`;
          })
          .join("");
    } else {
      const colors = ramp(stops, String(options.space), String(options.hue));
      const marks = Array.from({ length: 33 }, (_, i) => {
        const [r, g, b, a] = colors[Math.round((i / 32) * TABLE)];
        return `<stop offset="${percent(i / 32)}" stop-color="${hexOf([r, g, b])}"${a < 1 ? ` stop-opacity="${a.toFixed(3)}"` : ""}/>`;
      }).join("");
      const angle = (Number(options.angle) * Math.PI) / 180;
      const half = (Math.abs(width * Math.sin(angle)) + Math.abs(height * Math.cos(angle))) / 2;
      const [dx, dy] = [Math.sin(angle) * half, -Math.cos(angle) * half];
      const def =
        type === "linear"
          ? `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${width / 2 - dx}" y1="${height / 2 - dy}" x2="${width / 2 + dx}" y2="${height / 2 + dy}">${marks}</linearGradient>`
          : `<radialGradient id="g" gradientUnits="userSpaceOnUse" cx="${width / 2}" cy="${height / 2}" r="${Math.hypot(width / 2, height / 2)}">${marks}</radialGradient>`;
      body = `${def}<rect width="100%" height="100%" fill="url(#g)"/>`;
    }
    return svgOutput("gradient.svg", width, height, body, facts);
  }

  if (type === "mesh") {
    const layers = stops.map((s) => `radial-gradient(at ${percent(s.point![0])} ${percent(s.point![1])}, ${css(s)} 0, ${hexOf(s.rgb, 0.001)} 60%)`);
    return textOutput(`background-color: ${hexOf(stops[0].rgb)};\nbackground-image:\n  ${layers.join(",\n  ")};`, facts);
  }
  const space = String(options.space);
  const inSpace = space === "srgb" ? "" : ` in ${space}${options.hue === "longer" && (space === "oklch" || space === "hsl") ? " longer hue" : ""}`;
  const shape = type === "linear" ? `${options.angle}deg` : type === "radial" ? "circle" : `from ${options.angle}deg`;
  const list = stops.map((s) => `${css(s)} ${percent(s.at)}`).join(", ");
  const modern = `background-image: ${type}-gradient(${shape}${inSpace}, ${list});`;
  if (!inSpace) return textOutput(modern, facts);
  const fallback = `background-image: ${type}-gradient(${shape}, ${list});`;
  return textOutput(`${fallback}\n${modern}`, [...facts, "First line is for older browsers"]);
};
