import type { Output, Sample } from "../../core/contract";

const DRAWING = `<?xml version="1.0"?><!-- note --><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" onload="x()"><metadata>m</metadata><rect id="keep-me" x="1.23456" y="2" width="10.000" height="10" fill="#ff0000"/><script>alert(1)</script></svg>`;
const given = (text: string) => ({ files: [{ name: "a.svg", blob: new Blob([text]) }] });
const text =
  (has: string[], not: string[] = []) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const svg = await output.file.blob.text();
    for (const part of has) if (!svg.includes(part)) throw new Error(`No ${part} in ${svg}`);
    for (const part of not) if (svg.includes(part)) throw new Error(`Still has ${part} in ${svg}`);
  };

const samples: Sample[] = [
  { name: "removes clutter", inputs: given(DRAWING), expect: text(["<svg"], ["note", "metadata", "<?xml"]) },
  {
    name: "removes unused ids",
    inputs: given('<svg xmlns="http://www.w3.org/2000/svg"><rect id="unused" width="4" height="4"/></svg>'),
    expect: text(["<svg"], ["unused"]),
  },
  { name: "keeps ids on request", inputs: given(DRAWING), options: { ids: true }, expect: text(['id="keep-me"']) },
  { name: "light keeps numbers", inputs: given(DRAWING), options: { level: "light" }, expect: text(["1.23456"], ["metadata", "note"]) },
  { name: "strong drops the fixed size", inputs: given(DRAWING), options: { level: "strong" }, expect: text(["viewBox"], ['width="20"', "1.23456"]) },
  { name: "removes scripts", inputs: given(DRAWING), options: { scripts: true }, expect: text(["<svg"], ["script", "onload"]) },
  { name: "rejects broken markup", inputs: given('<svg><rect x="1></svg>'), error: "invalid_input" },
  { name: "rejects other text", inputs: given("hello"), error: "invalid_input" },
  { name: "rejects an empty file", inputs: given(""), error: "invalid_input" },
];
export default samples;
