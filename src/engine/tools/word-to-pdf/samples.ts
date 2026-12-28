import { PDFDocument } from "@cantoo/pdf-lib";
import { strToU8, zipSync } from "fflate";
import type { Output, Sample } from "../../core/contract";

const docx = (body: string) => ({
  name: "letter.docx",
  blob: new Blob([zipSync({ "word/document.xml": strToU8(`<w:document><w:body>${body}</w:body></w:document>`) }) as Uint8Array<ArrayBuffer>]),
});
const paragraph = (text: string) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;

const pages = (wanted: number) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  const pdf = await PDFDocument.load(await output.file.blob.arrayBuffer());
  if (pdf.getPageCount() !== wanted || output.file.name !== "letter.pdf") throw new Error(`${pdf.getPageCount()} ${output.file.name}`);
};

const samples = (): Sample[] => [
  { name: "writes a page", inputs: { files: [docx(paragraph("Dear team, the workshop opens on Monday."))] }, expect: pages(1) },
  { name: "runs on to more pages", inputs: { files: [docx(paragraph("Oak boards and glue.").repeat(60))] }, expect: pages(2) },
  { name: "rejects an empty document", inputs: { files: [docx("")] }, error: "invalid_input" },
  { name: "rejects another kind of file", inputs: { files: [{ name: "a.txt", blob: new Blob(["hi"]) }] }, error: "unsupported_format" },
];
export default samples;
