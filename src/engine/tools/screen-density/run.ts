import { readNumber, short } from "../../core/calc-input";
import type { RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const ARCMINUTE = Math.PI / 180 / 60;

export const run: RunTool = (_, options) => {
  const wide = Math.round(readNumber(options.width, "Width", { min: 1, max: 100_000 }));
  const high = Math.round(readNumber(options.height, "Height", { min: 1, max: 100_000 }));
  const metric = options.unit === "cm";
  const diagonal = readNumber(options.diagonal, "Diagonal", { min: 0.1, max: 100_000 }) / (metric ? 2.54 : 1);
  const distance = readNumber(options.distance, "Viewing distance", { min: 0.1, max: 1_000_000, empty: 0 }) / (metric ? 2.54 : 1);
  const pixels = Math.hypot(wide, high);
  const ppi = pixels / diagonal;
  const [w, h] = [wide / ppi, high / ppi];
  const length = (inches: number) => (metric ? `${short(inches * 2.54, 4)} cm` : `${short(inches, 4)} in`);
  const by = gcd(wide, high);
  const rows: [string, string][] = [
    ["Pixel density", `${short(ppi, 4)} PPI`],
    ["Screen size", `${length(w)} × ${length(h)}`],
    ["Pixel pitch", `${short(25.4 / ppi, 4)} mm`],
    ["Resolution", `${((wide * high) / 1e6).toFixed(2)} megapixels, ${wide / by}:${high / by}`],
    // One pixel covers one arcminute here, the usual figure for 20/20 eyesight.
    ["Pixels blend together beyond", length(1 / ppi / Math.tan(ARCMINUTE))],
  ];
  if (distance) {
    const perDegree = 2 * distance * Math.tan(Math.PI / 360) * ppi;
    rows.push(["Pixels per degree at your distance", short(perDegree, 3)]);
    rows.push(["Horizontal field of view", `${short((2 * Math.atan(w / 2 / distance) * 180) / Math.PI, 3)}°`]);
    rows.push(["Sharpness there", perDegree >= 60 ? "Single pixels are hard to see" : "Single pixels can be seen"]);
  }
  return recordOutput(rows, [`${short(ppi, 4)} PPI`]);
};
