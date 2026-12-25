import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { readPdf } from "../../core/pdfjs";

const signs = (word: string, onPages: number[]) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  if (!output.facts[0].includes("not a digital signature")) throw new Error("Must say it is visual only");
  const { task, pdf } = await readPdf(output.file, "", "x");
  for (let n = 1; n <= pdf.numPages; n++) {
    const content = await (await pdf.getPage(n)).getTextContent();
    const found = content.items.some((item) => "str" in item && item.str.includes(word));
    if (found !== onPages.includes(n)) throw new Error(`Page ${n}: found=${found}`);
  }
  await task.destroy();
};

const png = "iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGP4z8DAwPAfAAcAAf9+CLHQAAAAAElFTkSuQmCC";
const picture = { name: "me.png", blob: new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))]) };

const samples = async (): Promise<Sample[]> => {
  const doc = await makePdf("a.pdf", ["One", "Two"]);
  const files = { files: [doc] };
  return [
    { name: "signs the last page", inputs: files, options: { name: "Ada Carpenter" }, expect: signs("Ada Carpenter", [2]) },
    { name: "adds a line of text", inputs: files, options: { name: "Ada", note: "25 December 2026", pages: "1" }, expect: signs("December", [1]) },
    { name: "places a picture", inputs: { files: [doc, picture] }, expect: signs("Ada", []) },
    { name: "needs a name or picture", inputs: files, options: { name: " " }, error: "invalid_input" },
    { name: "takes one PDF", inputs: { files: [doc, doc] }, error: "invalid_input" },
    { name: "rejects pages that do not exist", inputs: files, options: { pages: "3" }, error: "invalid_input" },
    { name: "rejects letters the font lacks", inputs: files, options: { name: "王" }, error: "invalid_input" },
  ];
};
export default samples;
