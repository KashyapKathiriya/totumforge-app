import type { Output, Sample } from "../../core/contract";

const every =
  (total: number, length: number, ...patterns: RegExp[]) =>
  (output: Output) => {
    if (output.kind !== "text") throw new Error("Expected text");
    const passwords = output.value.split("\n");
    if (passwords.length !== total || new Set(passwords).size !== total) throw new Error("Expected that many different passwords");
    if (!passwords.every((p) => p.length === length && patterns.every((pattern) => pattern.test(p)))) throw new Error("A password breaks the rules");
  };

const samples: Sample[] = [
  { name: "uses every kind", options: { count: 100, length: 8 }, expect: every(100, 8, /[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/) },
  { name: "skips look-alikes", options: { count: 100, length: 64 }, expect: every(100, 64, /^[^lI1O0]+$/) },
  { name: "uses only numbers", options: { count: 1, length: 12, lower: false, upper: false, symbols: false }, expect: every(1, 12, /^[2-9]+$/) },
  {
    name: "uses chosen symbols",
    options: { count: 5, length: 20, lower: false, upper: false, digits: false, custom: "#-!" },
    expect: every(5, 20, /^[#!-]+$/),
  },
  { name: "needs at least one kind", options: { lower: false, upper: false, digits: false, symbols: false }, error: "invalid_input" },
];
export default samples;
