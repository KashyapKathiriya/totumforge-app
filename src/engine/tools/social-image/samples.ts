import type { Output, Sample } from "../../core/contract";

// Node has no canvas, so these all come out as SVG.
const svg =
  (...parts: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const text = await output.file.blob.text();
    for (const part of parts) if (!text.includes(part)) throw new Error(`No ${part} in ${text}`);
  };
const inputs = { title: "Sharpening a plane iron", subtitle: "A short guide", footer: "example.com" };

const samples: Sample[] = [
  { name: "link preview", inputs, expect: svg('width="1200" height="630"', "A short guide", "example.com") },
  { name: "story", inputs, options: { size: "story", template: "center" }, expect: svg('height="1920"', 'text-anchor="middle"') },
  { name: "safe area guides", inputs, options: { size: "banner", guides: true }, expect: svg('x="507" y="509" width="1546" height="423"') },
  { name: "title only, escaped", inputs: { title: "<Fish & chips>" }, options: { format: "svg" }, expect: svg("&lt;Fish", "&amp;") },
  { name: "a very long word is cut", inputs: { title: "x".repeat(300) }, expect: svg("<text") },
  { name: "rejects no title", inputs: { title: "  " }, error: "invalid_input" },
  { name: "rejects an essay", inputs: { title: "word ".repeat(200) }, error: "too_large" },
];
export default samples;
