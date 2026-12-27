import { strToU8, zipSync } from "fflate";
import type { Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

const has =
  (...wanted: string[]) =>
  (output: Output) => {
    if (output.kind !== "text") throw new Error("Expected text");
    for (const part of wanted) if (!output.value.includes(part)) throw new Error(`Missing ${part} in ${output.value}`);
  };

const samples = async (): Promise<Sample[]> => {
  const files = { files: await sampleFiles() };
  const zip = zipSync({ "a.txt": strToU8("hello") }) as Uint8Array<ArrayBuffer>;
  const run = (text: string, props = "") => `<w:r><w:rPr>${props}</w:rPr><w:t>${text}</w:t></w:r>`;
  const hidden = zipSync({
    "word/document.xml": strToU8(
      `<w:document><w:body><w:p>${run("shown", '<w:vanish w:val="0"/>')}${run("hidden", "<w:vanish/>")}</w:p></w:body></w:document>`,
    ),
  }) as Uint8Array<ArrayBuffer>;
  return [
    {
      name: "keeps text whose hidden mark is turned off",
      inputs: { files: [{ name: "a.docx", blob: new Blob([hidden]) }] },
      expect: (output) => {
        if (output.kind !== "text" || output.value.trim() !== "shown") throw new Error(JSON.stringify(output));
      },
    },
    {
      name: "writes Markdown",
      inputs: files,
      expect: has(
        "# Workshop guide",
        "**sharp**",
        "*clear*",
        "1. Sharpen the chisels\n2. Oil the planes\n- Oak boards",
        "[Supplier list](https://example.com/wood)",
        "| Part | Length |\n| --- | --- |\n| Leg | 720 mm |",
      ),
    },
    {
      name: "writes HTML",
      inputs: files,
      options: { to: "html" },
      expect: has("<h1>Workshop guide</h1>", "<ol><li>", "<th>Part</th>", '<a href="https://example.com/wood">'),
    },
    { name: "rejects another ZIP", inputs: { files: [{ name: "a.zip", blob: new Blob([zip]) }] }, error: "unsupported_format" },
    { name: "rejects a text file", inputs: { files: [{ name: "a.doc", blob: new Blob(["hello"]) }] }, error: "unsupported_format" },
    {
      name: "rejects a damaged file",
      inputs: { files: [{ name: "a.docx", blob: new Blob([new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3])]) }] },
      error: "invalid_input",
    },
  ];
};
export default samples;
