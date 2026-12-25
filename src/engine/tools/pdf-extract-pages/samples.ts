import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";

const gives =
  (...counts: number[]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const found = await Promise.all(
      (output.parts ?? [output.file]).map(async ({ blob }) => (await PDFDocument.load(await blob.arrayBuffer())).getPageCount()),
    );
    if (found.join() !== counts.join()) throw new Error(`Unexpected page counts: ${found}`);
  };

const samples = async (): Promise<Sample[]> => {
  const files = { files: [await makePdf("a.pdf", ["1", "2", "3", "4"])] };
  const locked = { files: [await makePdf("l.pdf", ["1", "2"], "clamp")] };
  return [
    { name: "takes the first page by default", inputs: files, expect: gives(1) },
    { name: "takes ranges and repeats", inputs: files, options: { pages: "4, 2-3, 4" }, expect: gives(4) },
    { name: "removes pages instead", inputs: files, options: { pages: "2", mode: "remove" }, expect: gives(3) },
    { name: "saves one file per page", inputs: files, options: { pages: "2-3", separate: true }, expect: gives(1, 1) },
    { name: "opens a locked file", inputs: locked, options: { password: "clamp" }, expect: gives(1) },
    { name: "asks for a password", inputs: locked, error: "password_required" },
    { name: "needs pages", inputs: files, options: { pages: " " }, error: "invalid_input" },
    { name: "rejects pages that do not exist", inputs: files, options: { pages: "5" }, error: "invalid_input" },
    { name: "refuses to remove everything", inputs: files, options: { pages: "1-4", mode: "remove" }, error: "invalid_input" },
  ];
};
export default samples;
