import type { Output, Sample } from "../../core/contract";

const rows = (wanted: Record<string, string>) => (output: Output) => {
  if (output.kind !== "record") throw new Error("Expected a record");
  for (const [label, value] of Object.entries(wanted)) {
    const found = output.rows.find((row) => row.label === label)?.value;
    if (found !== value) throw new Error(`${label}: expected ${value}, got ${found}`);
  }
};

const samples: Sample[] = [
  {
    name: "counts a short text",
    inputs: { text: "A well-made tool isn't loud. It works!\n\nKeep it sharp." },
    expect: rows({ Words: "10", Sentences: "3", Paragraphs: "2", Lines: "3" }),
  },
  { name: "counts an emoji once", inputs: { text: "👩‍🔧 ok" }, expect: rows({ Words: "1", Characters: "4", "Without spaces": "3" }) },
  { name: "counts text without spaces", inputs: { text: "私は工具が好きです。" }, expect: rows({ Sentences: "1", Characters: "10" }) },
  { name: "handles empty text", inputs: { text: "" }, expect: rows({ Words: "0", Characters: "0", Sentences: "0", "Reading time": "0 s" }) },
  { name: "uses the reading speed", inputs: { text: "word ".repeat(300) }, options: { speed: 200 }, expect: rows({ "Reading time": "1 min 30 s" }) },
  { name: "handles a long text", inputs: { text: "word ".repeat(100_000) }, expect: rows({ Words: "100,000" }) },
];
export default samples;
