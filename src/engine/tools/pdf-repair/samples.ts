import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import type { EngineFile, Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { sampleFiles } from "./sample-files";

const gives = (pages: number) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  const pdf = await PDFDocument.load(await output.file.blob.arrayBuffer(), { throwOnInvalidObject: true });
  if (pdf.getPageCount() !== pages) throw new Error(`${pdf.getPageCount()} pages: ${output.facts.join("; ")}`);
};

/** A file written without packed object lists, then damaged. */
async function damaged(change: (text: string) => string): Promise<EngineFile> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const word of ["one", "two"]) pdf.addPage().drawText(word, { font, x: 50, y: 700 });
  const bytes = await pdf.save({ useObjectStreams: false });
  const text = change(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
  return { name: "broken.pdf", blob: new Blob([Uint8Array.from(text, (c) => c.charCodeAt(0))]) };
}

const samples = async (): Promise<Sample[]> => [
  { name: "rewrites a sound file", inputs: { files: [await makePdf("a.pdf", ["1", "2"])] }, expect: gives(2) },
  { name: "repairs a file that was cut off", inputs: { files: await sampleFiles() }, expect: gives(3) },
  { name: "repairs a wrong index", inputs: { files: [await damaged((t) => t.replace(/xref[\s\S]*$/, "xref\n0 1\ngarbage"))] }, expect: gives(2) },
  {
    name: "finds pages when the catalogue is gone",
    inputs: { files: [await damaged((t) => t.replace("/Type /Catalog", "/Type /Nothing").replace(/trailer[\s\S]*$/, ""))] },
    expect: gives(2),
  },
  { name: "asks for a password", inputs: { files: [await makePdf("l.pdf", ["1"], "clamp")] }, error: "password_required" },
  { name: "says when nothing is left", inputs: { files: [{ name: "a.pdf", blob: new Blob(["%PDF-1.7\nnothing here"]) }] }, error: "invalid_input" },
  {
    name: "says when the index was gone",
    inputs: { files: [await damaged((t) => t.replace(/xref[\s\S]*$/, ""))] },
    expect: (output) => {
      if (output.facts.some((fact) => fact.includes("No damage"))) throw new Error(output.facts.join());
    },
  },
];
export default samples;
