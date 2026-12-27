import type { Output, Sample } from "../../core/contract";

const rows = (wanted: Record<string, string>) => (output: Output) => {
  if (output.kind !== "record") throw new Error("Expected rows");
  for (const [label, value] of Object.entries(wanted)) {
    const found = output.rows.find((row) => row.label === label)?.value;
    if (found !== value) throw new Error(`Expected ${label} to be ${value}, got ${found}`);
  }
};
const reads = (color: string, HEX: string): Sample => ({ name: `reads ${color}`, inputs: { color }, expect: rows({ HEX }) });

const samples: Sample[] = [
  {
    name: "writes every form",
    inputs: { color: "red" },
    expect: rows({
      HEX: "#ff0000",
      RGB: "rgb(255 0 0)",
      HSL: "hsl(0 100% 50%)",
      HWB: "hwb(0 0% 0%)",
      OKLCH: "oklch(0.628 0.2577 29.23)",
      Lab: "lab(54.29 80.8 69.89)",
      CMYK: "cmyk(0% 100% 100% 0%)",
      Name: "red",
      "On white": "3.99 : 1",
    }),
  },
  {
    name: "writes a gray without a hue",
    inputs: { color: "#808080" },
    expect: rows({ OKLCH: "oklch(0.5999 0 0)", HSL: "hsl(0 0% 50.2%)", Name: "gray" }),
  },
  { name: "copes with black", inputs: { color: "#000" }, expect: rows({ CMYK: "cmyk(0% 0% 0% 100%)", OKLCH: "oklch(0 0 0)" }) },
  { name: "finds a near name", inputs: { color: "#fe0101" }, expect: rows({ "Nearest name": "red" }) },
  { name: "keeps transparency", inputs: { color: "#ff000080" }, expect: rows({ HEX: "#ff000080", RGB: "rgb(255 0 0 / 0.502)" }) },
  reads("f0a", "#ff00aa"),
  reads("rgba(107, 78, 255, 1)", "#6b4eff"),
  reads("rgb(100% 0% 50%)", "#ff0080"),
  reads("hsl(0.5turn 100% 50%)", "#00ffff"),
  reads("hwb(120 20% 20%)", "#33cc33"),
  reads("oklch(0.628 0.2577 29.23)", "#ff0000"),
  reads("lab(54.29 80.8 69.89)", "#ff0000"),
  reads("lch(29.57% 131.2 301.36)", "#0000ff"),
  reads("cmyk(0% 50% 100% 0%)", "#ff8000"),
  reads("Dark Slate Grey", "#2f4f4f"),
  {
    name: "brings a stronger color into range",
    inputs: { color: "oklch(0.7 0.4 150)" },
    expect: (output) => {
      if (output.kind !== "record" || !/^#[\da-f]{6}$/.test(output.swatch ?? "") || !output.facts[0].includes("Outside"))
        throw new Error(JSON.stringify(output));
    },
  },
  { name: "rejects other text", inputs: { color: "bluish" }, error: "invalid_input" },
  { name: "rejects missing parts", inputs: { color: "rgb(1 2)" }, error: "invalid_input" },
  { name: "rejects parts that are not numbers", inputs: { color: "rgb(a b c)" }, error: "invalid_input" },
];
export default samples;
