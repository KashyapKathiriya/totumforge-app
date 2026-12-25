import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { readPdf } from "../../core/pdfjs";
import { formatNumber } from "./numbers";

const reads =
  (...wanted: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const { task, pdf } = await readPdf(output.file, "", "x");
    const found = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const content = await (await pdf.getPage(n)).getTextContent();
      found.push(content.items.map((item) => ("str" in item ? item.str : "")).join(""));
    }
    await task.destroy();
    if (found.join("|") !== wanted.join("|")) throw new Error(`Got ${found.join("|")}`);
  };

const samples = async (): Promise<Sample[]> => {
  const blank = await PDFDocument.create();
  for (let i = 0; i < 3; i++) blank.addPage();
  const files = { files: [{ name: "plan.pdf", blob: new Blob([(await blank.save()) as Uint8Array<ArrayBuffer>]) }] };
  return [
    { name: "numbers every page", inputs: files, expect: reads("Page 1 of 3", "Page 2 of 3", "Page 3 of 3") },
    { name: "skips the cover", inputs: files, options: { skip: "1", footer: "{page}/{total}" }, expect: reads("", "1/2", "2/2") },
    { name: "counts skipped pages", inputs: files, options: { skip: "1", countSkipped: true, footer: "{page}" }, expect: reads("", "2", "3") },
    { name: "starts later in roman", inputs: files, options: { start: 4, style: "roman", footer: "{page}" }, expect: reads("iv", "v", "vi") },
    { name: "adds a header", inputs: files, options: { header: "{file}", footer: "", skip: "2-3" }, expect: reads("plan", "", "") },
    {
      name: "writes letters and numerals",
      inputs: files,
      expect: () => {
        const got = [formatNumber(28, "letters"), formatNumber(1999, "ROMAN"), formatNumber(0, "roman")].join();
        if (got !== "bb,MCMXCIX,0") throw new Error(got);
      },
    },
    {
      name: "saves a locked file unlocked",
      inputs: { files: [await makePdf("l.pdf", ["Secret"], "clamp")] },
      options: { password: "clamp", footer: "end" },
      expect: async (output) => {
        if (output.kind !== "file") throw new Error("Expected a file");
        await PDFDocument.load(await output.file.blob.arrayBuffer());
        await reads("SecretPage 1 of 1end")(output);
      },
    },
    { name: "needs some text", inputs: files, options: { footer: "" }, error: "invalid_input" },
    { name: "refuses to skip everything", inputs: files, options: { skip: "1-3" }, error: "invalid_input" },
    { name: "rejects letters the font lacks", inputs: files, options: { footer: "頁 {page}" }, error: "invalid_input" },
  ];
};
export default samples;
