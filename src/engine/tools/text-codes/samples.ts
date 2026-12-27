import type { OptionValues, Sample } from "../../core/contract";

const gives = (text: string, expect: string, options: OptionValues = {}): Sample => ({
  name: `${options.code ?? "morse"}: ${text}`,
  inputs: { text },
  options,
  expect,
});

const samples: Sample[] = [
  gives("SOS now!", "... --- ... / -. --- .-- -.-.--"),
  gives("... --- ... / -. ---", "SOS NO", { mode: "decode" }),
  gives("Ab 1", "Alfa Bravo / 1", { code: "nato" }),
  gives("Alfa Bravo / 1", "AB 1", { code: "nato", mode: "decode" }),
  gives("Hello, World", "Uryyb, Jbeyq", { code: "caesar" }),
  gives("Khoor", "Hello", { code: "caesar", shift: 3, mode: "decode" }),
  gives("Abz", "Zya", { code: "atbash" }),
  gives("ab!", "¡qɐ", { code: "flip" }),
  gives("abé👍🏽", "👍🏽éba", { code: "reverse" }),
  { name: "not morse", inputs: { text: "abc" }, options: { mode: "decode" }, error: "invalid_input" },
  gives("Alfa 😀 7", "A😀7", { code: "nato", mode: "decode" }),
];
export default samples;
