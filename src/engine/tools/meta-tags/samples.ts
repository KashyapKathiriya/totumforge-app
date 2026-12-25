import type { Output, Sample } from "../../core/contract";

const has =
  (parts: string[], facts: string[] = []) =>
  (output: Output) => {
    if (output.kind !== "text") throw new Error("Expected text");
    for (const part of parts) if (!output.value.includes(part)) throw new Error(`Missing ${part} in ${output.value}`);
    for (const fact of facts) if (!output.facts.includes(fact)) throw new Error(`Missing ${fact} in ${output.facts}`);
  };

const samples: Sample[] = [
  {
    name: "full set",
    inputs: {
      title: 'Chisels & "planes"',
      description: "d".repeat(100),
      url: "https://example.com/a",
      image: "https://example.com/a.png",
      handle: "@shop",
    },
    expect: has(
      ["<title>Chisels &amp; &quot;planes&quot;</title>", "summary_large_image", 'content="@shop"', 'rel="canonical"'],
      ["Title 18 of 60: short", "Description 100 of 160: good"],
    ),
  },
  {
    name: "title only",
    inputs: { title: "t".repeat(70) },
    expect: has(['content="summary"'], ["Title 70 of 60: likely to be cut off", "Description 0 of 160: missing"]),
  },
  { name: "no title", inputs: { description: "x" }, error: "invalid_input" },
  { name: "half an address", inputs: { title: "A", image: "a.png" }, error: "invalid_input" },
  { name: "bad handle", inputs: { title: "A", handle: "no spaces here" }, error: "invalid_input" },
];
export default samples;
