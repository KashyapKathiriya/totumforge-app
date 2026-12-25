import type { OptionValues, Output, Sample } from "../../core/contract";

const svg = (name: string, options: OptionValues, ...parts: string[]): Sample => ({
  name,
  options,
  expect: async (output: Output) => {
    const text = output.kind === "file" ? await output.file.blob.text() : output.kind === "text" ? output.value : "";
    for (const part of parts) if (!text.includes(part)) throw new Error(`No ${part} in ${text.slice(0, 400)}`);
  },
});

const samples: Sample[] = [
  svg("dots", {}, "<circle", 'width="1200" height="630"'),
  svg("lines", { pattern: "lines" }, "<rect"),
  svg("diagonal", { pattern: "diagonal" }, "rotate(45)"),
  svg("grid as CSS", { pattern: "grid", output: "css" }, "linear-gradient(to right"),
  svg("checker as CSS", { pattern: "checker", output: "css", size: 20 }, "conic-gradient", "40px 40px"),
  svg("noise repeats itself", { pattern: "noise", weight: 4, seed: 7 }, "fill-opacity"),
  svg("noise as CSS", { pattern: "noise", weight: 4, output: "css" }, 'url("data:image/svg+xml,%3Csvg', "%23"),
  { name: "PNG needs canvas", options: { output: "png" }, error: "browser_unsupported" },
];
export default samples;
