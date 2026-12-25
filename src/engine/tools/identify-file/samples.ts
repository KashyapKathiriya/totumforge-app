import { strToU8, zipSync } from "fflate";
import type { Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

const gives = (name: string, content: string | Uint8Array, type: string, matches: RegExp): Sample => ({
  name: `${type}: ${name}`,
  inputs: { files: [{ name, blob: new Blob([content as BlobPart]) }] },
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Expected a record");
    const row = (label: string) => output.rows.find((r) => r.label === label)?.value ?? "";
    if (row("Type") !== type || !matches.test(row("Name matches content"))) throw new Error(`${row("Type")} / ${row("Name matches content")}`);
  },
});

const samples = async (): Promise<Sample[]> => {
  const [photo] = await sampleFiles();
  return [
    gives("photo.jpg", new Uint8Array(await photo.blob.arrayBuffer()), "PNG image", /^No, \.jpg/),
    gives("a.docx", zipSync({ "word/document.xml": strToU8("<a/>") }), "Word document", /^Yes/),
    gives("a.zip", zipSync({ "a.txt": strToU8("a") }), "ZIP archive", /^Yes/),
    gives("data.json", '{"a":1}', "JSON data", /^Yes/),
    gives("readme", "BM is not a bitmap here", "Plain text (UTF-8)", /^Yes/),
    gives("report.pdf", "MZ\u0090\u0000", "Windows program", /^No/),
    gives("x.bin", new Uint8Array([0, 1, 2, 3, 4]), "Unknown binary data", /Cannot tell/),
    { name: "empty file", inputs: { files: [{ name: "a", blob: new Blob() }] }, error: "invalid_input" },
  ];
};
export default samples;
