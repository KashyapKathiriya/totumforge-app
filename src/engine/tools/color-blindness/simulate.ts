import type { Three } from "../../core/color";

/** Machado, Oliveira and Fernandes (2009), full strength, for linear RGB. */
const MATRICES: Record<string, number[]> = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
  mono: [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722],
};
export const TYPES: { id: string; label: string }[] = [
  { id: "protan", label: "Protanopia (no red)" },
  { id: "deutan", label: "Deuteranopia (no green)" },
  { id: "tritan", label: "Tritanopia (no blue)" },
  { id: "mono", label: "No color" },
];

const LINEAR = Float64Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const STORED = Uint8ClampedArray.from({ length: 4097 }, (_, i) => {
  const n = i / 4096;
  return Math.round(255 * (n <= 0.0031308 ? 12.92 * n : 1.055 * n ** (1 / 2.4) - 0.055));
});
const stored = (n: number) => STORED[Math.round(4096 * Math.min(1, Math.max(0, n)))];

/** A new copy of the pixels as this kind of eye sees them. Strength goes from 0 to 1. */
export function simulate(rgba: Uint8ClampedArray, type: string, strength: number): Uint8ClampedArray<ArrayBuffer> {
  const m = MATRICES[type].map((n, i) => n * strength + (i % 4 === 0 ? 1 - strength : 0));
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    const [r, g, b] = [LINEAR[rgba[i]], LINEAR[rgba[i + 1]], LINEAR[rgba[i + 2]]];
    out[i] = stored(m[0] * r + m[1] * g + m[2] * b);
    out[i + 1] = stored(m[3] * r + m[4] * g + m[5] * b);
    out[i + 2] = stored(m[6] * r + m[7] * g + m[8] * b);
    out[i + 3] = rgba[i + 3];
  }
  return out;
}

export function simulateColor(rgb: Three, type: string, strength: number): Three {
  const pixel = Uint8ClampedArray.from([...rgb.map((n) => Math.round(n * 255)), 255]);
  const [r, g, b] = simulate(pixel, type, strength);
  return [r / 255, g / 255, b / 255];
}
