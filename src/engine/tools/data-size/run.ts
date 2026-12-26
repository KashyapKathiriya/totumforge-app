import { ungroup } from "../../core/calc-input";
import { ToolError, type RunTool } from "../../core/contract";
import { recordOutput } from "../../core/text";

const POWER: Record<string, number> = { "": 0, k: 1, m: 2, g: 3, t: 4, p: 5 };
const bad = (text: string, fix: string) => new ToolError("invalid_input", `“${text.slice(0, 30)}” was not understood.`, { fix });

/** Reads "4.7 GB", "700 MiB" or "12 kbit" as a number of bits. A capital B is bytes. */
function bits(text: string, fix: string): number {
  const [, number, prefix, binary, unit] = /^([\d.,]+)\s*([kmgtp]?)(i?)(b|bytes?|bits?)(?:\/s|ps)?$/i.exec(text) ?? [];
  const value = Number(ungroup(number ?? ""));
  if (!number || !Number.isFinite(value) || (binary && !prefix)) throw bad(text, fix);
  const isBytes = unit === "B" || /^byte/i.test(unit);
  return value * (binary ? 1024 : 1000) ** POWER[prefix.toLowerCase()] * (isBytes ? 8 : 1);
}

const number = (n: number) => Number(n.toPrecision(6)).toLocaleString("en", { maximumSignificantDigits: 6 });

/** Counts of bytes and bits are shown in full. */
const exact = (n: number) => (Number.isInteger(n) ? n.toLocaleString("en") : number(n));

function duration(seconds: number) {
  if (seconds < 60) return `${number(seconds)} seconds`;
  const whole = Math.round(seconds);
  const parts = [
    [Math.floor(whole / 86400), "d"],
    [Math.floor(whole / 3600) % 24, "h"],
    [Math.floor(whole / 60) % 60, "min"],
    [whole % 60, "s"],
  ] as const;
  return parts
    .filter(([n]) => n)
    .map(([n, unit]) => `${n.toLocaleString("en")} ${unit}`)
    .join(" ");
}

export const run: RunTool = (inputs) => {
  const size = bits(String(inputs.size ?? "").trim(), "Write a size such as 4.7 GB or 700 MiB.");
  const bytes = size / 8;
  const rows: [string, string][] = [
    ["Bytes", exact(bytes)],
    ["Decimal", `${number(bytes / 1e3)} kB, ${number(bytes / 1e6)} MB, ${number(bytes / 1e9)} GB`],
    ["Binary", `${number(bytes / 1024)} KiB, ${number(bytes / 1024 ** 2)} MiB, ${number(bytes / 1024 ** 3)} GiB`],
    ["Bits", exact(size)],
  ];
  const typed = String(inputs.speed ?? "").trim();
  if (typed) {
    const speed = bits(typed, "Write a speed such as 100 Mbps or 12 MB/s.");
    if (speed <= 0) throw bad(typed, "The speed has to be more than zero.");
    rows.push(["Time", duration(size / speed)]);
  }
  return recordOutput(rows, typed ? ["Without the network's own overhead"] : []);
};
