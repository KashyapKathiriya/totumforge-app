import { strFromU8, unzipSync } from "fflate";
import type { Output, Sample } from "../../core/contract";

const holds =
  (name: string, ...wanted: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file" || output.file.name !== name) throw new Error(JSON.stringify(output));
    const parts = unzipSync(new Uint8Array(await output.file.blob.arrayBuffer()));
    const xml = strFromU8(parts["word/document.xml"]) + strFromU8(parts["word/_rels/document.xml.rels"]);
    for (const part of wanted) if (!xml.includes(part)) throw new Error(`Missing ${part} in ${xml}`);
  };

const samples: Sample[] = [
  {
    name: "writes headings, lists, tables and links",
    inputs: { text: "# Notes\n\nSee [this](https://example.com).\n\n1. one\n2. two\n\n| a |\n|---|\n| b |" },
    expect: holds("Notes.docx", "Heading1", "w:hyperlink", "https://example.com", "w:numId", "<w:tbl>"),
  },
  { name: "rejects empty text", inputs: { text: " " }, error: "invalid_input" },
];
export default samples;
