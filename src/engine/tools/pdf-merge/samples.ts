import { PDFDocument, PDFName } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";

const read = async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  return PDFDocument.load(await output.file.blob.arrayBuffer());
};
const hasPages = (total: number) => async (output: Output) => {
  const pages = (await read(output)).getPageCount();
  if (pages !== total) throw new Error(`Expected ${total} pages, got ${pages}`);
};

const samples = async (): Promise<Sample[]> => {
  const a = await makePdf("a.pdf", ["A1", "A2", "A3"]);
  const b = await makePdf("b.pdf", ["B1"]);
  const locked = await makePdf("locked.pdf", ["L1", "L2"], "clamp");
  const damaged = { name: "damaged.pdf", blob: new Blob(["%PDF-1.7\nnothing here"]) };
  return [
    { name: "joins every page", inputs: { files: [a, b, a] }, expect: hasPages(7) },
    {
      name: "takes page ranges",
      inputs: {
        files: [
          { ...a, fields: { pages: "3-2, 1" } },
          { ...a, fields: { pages: "2-" } },
        ],
      },
      expect: hasPages(5),
    },
    {
      name: "adds one bookmark per file",
      inputs: { files: [a, b] },
      expect: async (output) => {
        const outlines = (await read(output)).catalog.lookup(PDFName.of("Outlines"));
        if (!String(outlines).includes("/Count 2")) throw new Error(`Expected two bookmarks, got ${outlines}`);
      },
    },
    { name: "opens a locked file", inputs: { files: [a, { ...locked, fields: { password: "clamp" } }] }, expect: hasPages(5) },
    { name: "asks for a missing password", inputs: { files: [a, locked] }, error: "password_required" },
    { name: "rejects a wrong password", inputs: { files: [a, { ...locked, fields: { password: "vise" } }] }, error: "password_required" },
    { name: "rejects pages that do not exist", inputs: { files: [a, { ...b, fields: { pages: "4" } }] }, error: "invalid_input" },
    { name: "rejects a damaged file", inputs: { files: [a, damaged] }, error: "invalid_input" },
    { name: "rejects another kind of file", inputs: { files: [a, { name: "a.txt", blob: new Blob(["hello"]) }] }, error: "unsupported_format" },
    { name: "needs two files", inputs: { files: [a] }, error: "invalid_input" },
  ];
};
export default samples;
