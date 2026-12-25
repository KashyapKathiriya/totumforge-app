import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { readPdf } from "../../core/pdfjs";

const stamps =
  (...wanted: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const found: string[] = [];
    for (const part of output.parts ?? [output.file]) {
      const { task, pdf } = await readPdf(part, "", "x");
      for (let n = 1; n <= pdf.numPages; n++) {
        const content = await (await pdf.getPage(n)).getTextContent();
        const mark = content.items.flatMap((item) => ("str" in item && /\d{3}/.test(item.str) ? [item.str] : []));
        found.push(mark.join());
      }
      await task.destroy();
    }
    if (found.join("|") !== wanted.join("|")) throw new Error(found.join("|"));
  };

const samples = async (): Promise<Sample[]> => {
  const a = await makePdf("a.pdf", ["A", "B"]);
  const b = await makePdf("b.pdf", ["C"]);
  return [
    { name: "continues across files", inputs: { files: [a, b] }, expect: stamps("000001", "000002", "000003") },
    {
      name: "takes a prefix, width and start",
      inputs: { files: [a] },
      options: { prefix: "ACME-", digits: 4, start: 98 },
      expect: stamps("ACME-0098", "ACME-0099"),
    },
    { name: "handles the same file twice", inputs: { files: [b, b] }, options: { suffix: "-X" }, expect: stamps("000001-X", "000002-X") },
    { name: "rejects letters the font lacks", inputs: { files: [a] }, options: { prefix: "案" }, error: "invalid_input" },
    { name: "asks for a password", inputs: { files: [a, await makePdf("l.pdf", ["x"], "clamp")] }, error: "password_required" },
    { name: "needs a file", inputs: { files: [] }, error: "invalid_input" },
  ];
};
export default samples;
