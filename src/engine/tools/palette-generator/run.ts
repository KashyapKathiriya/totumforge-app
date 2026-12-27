import { fromOklab, fromPolar, intoRange, toOklab, toPolar, type Three } from "../../core/color";
import { hexOf, requireColor, splitColors } from "../../core/color-input";
import type { RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";
import { escapeXml, svgOutput } from "../../core/svg-doc";

/** Turns of the hue wheel, in degrees. */
const HARMONIES: Record<string, number[]> = {
  analogous: [0, -30, 30, -60, 60],
  complementary: [0, 180],
  split: [0, 150, 210],
  triadic: [0, 120, 240],
  tetradic: [0, 90, 180, 270],
  monochrome: [0, 0, 0, 0, 0],
};
const STEPS = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"];
const at = (l: number, c: number, h: number) => hexOf(l >= 1 ? [1, 1, 1] : l <= 0 ? [0, 0, 0] : intoRange(fromOklab(fromPolar([l, c, h]))));

/** The color itself is step 500. Lighter steps go toward 0.975 and darker ones toward 0.22. */
function scale(rgb: Three): [string, string][] {
  const [l, c, h] = toPolar(toOklab(rgb), 0.0001);
  return STEPS.map((step, i) => {
    if (i === 5) return [step, hexOf(rgb)];
    const share = i < 5 ? (5 - i) / 5 : (i - 5) / 5;
    const end = i < 5 ? Math.max(0.975, l) : Math.min(0.22, l);
    return [step, at(l + (end - l) * share, c * (1 - share * (i < 5 ? 0.85 : 0.45)), h)];
  });
}

export const run: RunTool = (inputs, options) => {
  const base = requireColor(String(inputs.color ?? "")).rgb;
  const locked = splitColors(String(options.locked))
    .slice(0, 10)
    .map((text) => hexOf(requireColor(text).rgb));
  const [l, c, h] = toPolar(toOklab(base), 0.0001);
  const turns = HARMONIES[String(options.harmony)];
  const made = turns.map((turn, i) => {
    if (i === 0) return hexOf(base);
    if (options.harmony !== "monochrome") return at(l, c, (h + turn + 360) % 360);
    // Spread around the base lightness, skipping the base itself.
    const others = [0.25, 0.4, 0.55, 0.7, 0.85, 0.95]
      .sort((a, b) => Math.abs(b - l) - Math.abs(a - l))
      .slice(0, 4)
      .sort((a, b) => a - b);
    return at(others[i - 1], c * 0.85, h);
  });
  // Kept colors stay exactly as written and take the places after the base.
  const rest = made.slice(1).filter((hex) => !locked.includes(hex));
  const colors = [...new Set([made[0], ...locked, ...rest.slice(0, Math.max(0, made.length - 1 - locked.length))])];
  const names = colors.map((_, i) => `color-${i + 1}`);
  const groups = colors.map((hex, i) => ({ name: names[i], shades: options.tints ? scale(requireColor(hex).rgb) : [["", hex] as [string, string]] }));
  const key = (name: string, step: string) => (step ? `${name}-${step}` : name);
  const flat = groups.flatMap(({ name, shades }) => shades.map(([step, hex]) => ({ name: key(name, step), hex })));
  const facts = [count(colors.length, "color"), ...(locked.length ? [`${locked.length} kept`] : [])];
  // The harmonies turn the hue, which black, white and gray do not have.
  if (options.harmony !== "monochrome" && new Set(made).size === 1) facts.push("A gray has no hue to turn. Try One hue");

  if (options.export === "svg") {
    const columns = groups[0].shades.length === 1 ? colors.length : STEPS.length;
    const width = columns * 80;
    const body = flat
      .map(({ hex }, i) => {
        const [x, y] = [(i % columns) * 80, Math.floor(i / columns) * 100];
        return `<rect x="${x}" y="${y}" width="80" height="80" fill="${hex}"/><text x="${x + 40}" y="${y + 94}" font-family="monospace" font-size="11" text-anchor="middle" fill="#666">${escapeXml(hex)}</text>`;
      })
      .join("");
    return svgOutput("palette.svg", width, Math.ceil(flat.length / columns) * 100, body, facts);
  }
  if (options.export === "css") return textOutput(`:root {\n${flat.map((s) => `  --${s.name}: ${s.hex};`).join("\n")}\n}`, facts);
  if (options.export === "tailwind") return textOutput(`@theme {\n${flat.map((s) => `  --color-${s.name}: ${s.hex};`).join("\n")}\n}`, facts);
  if (options.export === "json") {
    // The shape of the Design Tokens format.
    const token = (hex: string) => ({ $type: "color", $value: hex });
    const tree = Object.fromEntries(
      groups.map(({ name, shades }) => [
        name,
        shades[0][0] ? Object.fromEntries(shades.map(([step, hex]) => [step, token(hex)])) : token(shades[0][1]),
      ]),
    );
    return textOutput(JSON.stringify(tree, null, 2), facts, "json");
  }
  return textOutput(flat.map((s) => (options.tints ? `${s.name}  ${s.hex}` : s.hex)).join("\n"), facts);
};
