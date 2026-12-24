import type { RecordOutput, TextFormat, TextOutput } from "./contract";

export const count = (n: number, word: string, many = `${word}s`) => `${n.toLocaleString("en")} ${n === 1 ? word : many}`;

export const byteLength = (text: string) => new TextEncoder().encode(text).length;

export const textOutput = (value: string, facts: string[], format: TextFormat = "plain"): TextOutput => ({
  kind: "text",
  value,
  format,
  facts,
});

export const recordOutput = (rows: [string, string][], facts: string[]): RecordOutput => ({
  kind: "record",
  rows: rows.map(([label, value]) => ({ label, value })),
  facts,
});
