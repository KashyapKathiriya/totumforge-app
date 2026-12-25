import type { Output, Sample } from "../../core/contract";

const one =
  (...parts: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const svg = await output.file.blob.text();
    for (const part of parts) if (!svg.includes(part)) throw new Error(`No ${part} in ${svg}`);
  };

const samples: Sample[] = [
  { name: "one size", inputs: { sizes: "600x400" }, expect: one('width="600" height="400"', "600 × 400") },
  { name: "one number is a square", inputs: { sizes: "128" }, expect: one('width="128" height="128"') },
  { name: "escapes the label", inputs: { sizes: "300x200" }, options: { label: "<A & B>" }, expect: one("&#60;A &#38; B&#62;") },
  {
    name: "a batch is a ZIP",
    inputs: { sizes: "1200x630\n600x400, 600x400" },
    expect: (output) => {
      if (output.kind !== "file") throw new Error("Expected a file");
      const names = output.parts?.map((part) => part.name).join();
      if (names !== "placeholder-1200x630.svg,placeholder-600x400.svg,placeholder-600x400-2.svg") throw new Error(names);
    },
  },
  { name: "PNG needs canvas", inputs: { sizes: "10x10" }, options: { format: "png" }, error: "browser_unsupported" },
  { name: "rejects words", inputs: { sizes: "big" }, error: "invalid_input" },
  { name: "rejects nothing", inputs: { sizes: "" }, error: "invalid_input" },
  { name: "rejects a giant", inputs: { sizes: "90000x2" }, error: "too_large" },
];
export default samples;
