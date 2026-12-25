import type { Output, Sample } from "../../core/contract";

const row = (label: string, value: string) => (output: Output) => {
  if (output.kind !== "record") throw new Error("Expected rows");
  const found = output.rows.find((r) => r.label === label)?.value;
  if (found !== value) throw new Error(`${label}: ${found}`);
};

const samples: Sample[] = [
  { name: "bold", inputs: { text: "Ab1!" }, options: { style: "bold" }, expect: "𝐀𝐛𝟏!" },
  { name: "italic h comes from elsewhere", inputs: { text: "hi" }, options: { style: "italic" }, expect: "ℎ𝑖" },
  { name: "script holes", inputs: { text: "Bego" }, options: { style: "script" }, expect: "ℬℯℊℴ" },
  { name: "double struck numbers", inputs: { text: "R2" }, options: { style: "double" }, expect: "ℝ𝟚" },
  { name: "keeps accents", inputs: { text: "é" }, options: { style: "bold" }, expect: "𝐞\u0301" },
  { name: "upside down", inputs: { text: "Hi!" }, options: { style: "upside-down" }, expect: "¡ᴉH" },
  { name: "struck through", inputs: { text: "no" }, options: { style: "strike" }, expect: "n\u0336o\u0336" },
  { name: "lists every style", inputs: { text: "Go 10" }, expect: row("Circled", "Ⓖⓞ ①⓪") },
  { name: "leaves other scripts", inputs: { text: "λ 中" }, options: { style: "sans" }, expect: "λ 中" },
  { name: "empty", inputs: { text: "  " }, error: "invalid_input" },
];
export default samples;
