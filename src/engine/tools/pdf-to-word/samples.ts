import { PDFDocument } from "@cantoo/pdf-lib";
import { strFromU8, unzipSync } from "fflate";
import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { plainText } from "../../core/html-blocks";
import { structure } from "../../core/pdf-structure";

const holds =
  (...wanted: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file" || !output.file.name.endsWith(".docx")) throw new Error("Expected a Word file");
    const xml = strFromU8(unzipSync(new Uint8Array(await output.file.blob.arrayBuffer()))["word/document.xml"]);
    for (const part of wanted) if (!xml.includes(part)) throw new Error(`Missing ${part} in ${xml}`);
  };

const samples = async (): Promise<Sample[]> => {
  const files = [await makePdf("notes.pdf", ["A & <b>", "Oil"])];
  const empty = await PDFDocument.create();
  empty.addPage();
  const blank = (await empty.save()) as Uint8Array<ArrayBuffer>;
  return [
    { name: "keeps headings, text and pages", inputs: { files }, expect: holds("Heading1", "A &amp; &lt;b&gt;", "pageBreakBefore") },
    {
      name: "joins the lines of a paragraph and words broken across them",
      inputs: { files },
      expect: () => {
        const line = (text: string, y: number) => ({ text, x: 40, y, width: text.length * 5, size: 11, bold: false, italic: false });
        const runs = [line("A work-", 40), line("bench is", 54), line("made of oak.", 68), line("Next part.", 110)];
        const found = structure([{ width: 400, height: 600, runs, pictures: [] }], true);
        const text = found.map((block) => (block.type === "paragraph" ? plainText(block.spans) : block.type)).join("|");
        if (text !== "A workbench is made of oak.|Next part.") throw new Error(text);
      },
    },
    { name: "rejects a file with no text", inputs: { files: [{ name: "blank.pdf", blob: new Blob([blank]) }] }, error: "invalid_input" },
    { name: "asks for a password", inputs: { files: [await makePdf("l.pdf", ["1"], "clamp")] }, error: "password_required" },
  ];
};
export default samples;
