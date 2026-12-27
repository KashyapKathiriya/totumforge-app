import { short } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

/** IEC 60062. */
const COLORS = ["black", "brown", "red", "orange", "yellow", "green", "blue", "violet", "grey", "white"];
const POWERS: Record<string, number> = { ...Object.fromEntries(COLORS.map((c, i) => [c, i])), gold: -1, silver: -2, pink: -3 };
const TOLERANCE: Record<string, number> = {
  brown: 1,
  red: 2,
  orange: 0.05,
  yellow: 0.02,
  green: 0.5,
  blue: 0.25,
  violet: 0.1,
  grey: 0.01,
  gold: 5,
  silver: 10,
};
const TEMPCO: Record<string, number> = { black: 250, brown: 100, red: 50, orange: 15, yellow: 25, green: 20, blue: 10, violet: 5, grey: 1 };
const fail = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });

const PREFIXES: [number, string][] = [
  [1e9, "G"],
  [1e6, "M"],
  [1e3, "k"],
  [1, ""],
  [1e-3, "m"],
  [1e-6, "µ"],
  [1e-9, "n"],
];
function si(value: number, unit: string): string {
  const [size, prefix] = PREFIXES.find(([size]) => Math.abs(value) >= size * 0.9999999) ?? PREFIXES[3];
  return `${short(value / size, 4)} ${prefix}${unit}`;
}
/** "4k7", "4.7k", "220", "1M" and "10 mA" all work. A capital M is mega and a small m is milli. */
function quantity(value: unknown, label: string): number | null {
  const text = String(value)
    .trim()
    // Unicode has a second ohm sign and a second micro sign.
    .replace(/\u2126/g, "Ω")
    .replace(/\u03bc/g, "µ")
    .replace(/\s|Ω|ohms?|(?<=[\dkKmMuµ.])[VAWR]$/g, "");
  if (!text) return null;
  const found = /^(\d*\.?\d*)([GMkKRmuµ]?)(\d*)$/.exec(text);
  const [, whole, prefix, rest] = found ?? [];
  const digits = rest ? `${whole}.${rest}` : whole;
  const scale: Record<string, number> = { G: 1e9, M: 1e6, k: 1e3, K: 1e3, R: 1, "": 1, m: 1e-3, u: 1e-6, µ: 1e-6 };
  const number = found && /\d/.test(digits) ? Number(digits) * scale[prefix] : NaN;
  if (!Number.isFinite(number) || number > 1e15) throw fail(`${label} cannot be read.`, "Write a value such as 4.7k, 220 or 15m.");
  return number;
}

export const run: RunTool = (_, options) => {
  if (options.mode === "decode") {
    const bands = String(options.bands)
      .toLowerCase()
      .replace(/gray/g, "grey")
      .replace(/purple/g, "violet")
      .split(/[\s,-]+/)
      .filter(Boolean);
    if (bands.length < 3 || bands.length > 6)
      throw fail("A resistor has 3 to 6 bands.", "Write the colors in order, such as yellow violet red gold.");
    const digits = bands.length > 4 ? 3 : 2;
    const value = bands.slice(0, digits).map((band) => {
      const digit = COLORS.indexOf(band);
      if (digit < 0) throw fail(`“${band.slice(0, 20)}” is not a digit color.`, `Use ${COLORS.join(", ")}.`);
      return digit;
    });
    const [multiplier, tolerance, tempco] = bands.slice(digits);
    if (!(multiplier in POWERS)) throw fail(`“${multiplier.slice(0, 20)}” is not a multiplier color.`, "Check the band before the tolerance.");
    if (tolerance && !(tolerance in TOLERANCE))
      throw fail(`“${tolerance.slice(0, 20)}” is not a tolerance color.`, "Read the bands from the other end.");
    if (tempco && !(tempco in TEMPCO)) throw fail(`“${tempco.slice(0, 20)}” is not a temperature color.`, "Read the bands from the other end.");
    const ohms = Number(value.join("")) * 10 ** POWERS[multiplier];
    const percent = tolerance ? TOLERANCE[tolerance] : 20;
    const rows: [string, string][] = [
      ["Resistance", si(ohms, "Ω")],
      ["Tolerance", `±${percent}%`],
      ["Range", `${si(ohms * (1 - percent / 100), "Ω")} to ${si(ohms * (1 + percent / 100), "Ω")}`],
    ];
    if (tempco) rows.push(["Temperature coefficient", `${TEMPCO[tempco]} ppm/K`]);
    return recordOutput(rows, [`${bands.length} bands`]);
  }

  if (options.mode === "bands") {
    const ohms = quantity(options.resistance, "Resistance");
    if (ohms === null || ohms <= 0) throw fail("Type a resistance.", "Write a value such as 4.7k.");
    const bandsFor = (digits: number) => {
      let power = Math.floor(Math.log10(ohms) + 1e-9) - digits + 1;
      let figures = Math.round(ohms / 10 ** power);
      if (figures === 10 ** digits) [figures, power] = [figures / 10, power + 1];
      if (power < -3) [figures, power] = [Math.round(ohms / 1e-3), -3];
      const multiplier = Object.keys(POWERS).find((color) => POWERS[color] === power);
      if (!multiplier) throw fail("No color code reaches this value.", "Use a value from 1 mΩ to 999 GΩ.");
      const colors = [...String(figures).padStart(digits, "0")].map((d) => COLORS[Number(d)]);
      return { text: [...colors, multiplier].join(" "), value: figures * 10 ** power };
    };
    const tolerance = String(options.tolerance);
    const color = Object.keys(TOLERANCE).find((c) => TOLERANCE[c] === Number(tolerance))!;
    const rows: [string, string][] = [];
    for (const [digits, label] of [
      [2, "4 bands"],
      [3, "5 bands"],
    ] as const) {
      const { text, value } = bandsFor(digits);
      const close = Math.abs(value - ohms) < ohms * 1e-9;
      rows.push([label, `${text} ${color}${close ? "" : ` (rounded to ${si(value, "Ω")})`}`]);
    }
    return recordOutput(rows, [`${si(ohms, "Ω")} ±${tolerance}%`]);
  }

  const known = {
    V: quantity(options.voltage, "Voltage"),
    I: quantity(options.current, "Current"),
    R: quantity(options.resistance, "Resistance"),
    P: quantity(options.power, "Power"),
  };
  const given = Object.entries(known).filter(([, value]) => value !== null);
  if (given.length !== 2)
    throw fail(`Ohm’s law needs two values, not ${given.length}.`, "Fill in exactly two of voltage, current, resistance and power.");
  if (given.some(([, value]) => value === 0)) throw fail("Zero leaves the other values undefined.", "Use values above zero.");
  let { V, I, R, P } = known;
  if (V !== null && I !== null) [R, P] = [V / I, V * I];
  else if (V !== null && R !== null) [I, P] = [V / R, (V * V) / R];
  else if (V !== null && P !== null) [I, R] = [P / V, (V * V) / P];
  else if (I !== null && R !== null) [V, P] = [I * R, I * I * R];
  else if (I !== null && P !== null) [V, R] = [P / I, P / (I * I)];
  else [V, I] = [Math.sqrt(P! * R!), Math.sqrt(P! / R!)];
  return recordOutput(
    [
      ["Voltage", si(V!, "V")],
      ["Current", si(I!, "A")],
      ["Resistance", si(R!, "Ω")],
      ["Power", si(P!, "W")],
    ],
    ["Ohm’s law"],
  );
};
