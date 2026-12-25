import type { Output, Sample } from "../../core/contract";
import { makePdf } from "../../core/sample-pdf";
import { readPdf } from "../../core/pdfjs";

const says = (word: string, onPages: number[]) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  const { task, pdf } = await readPdf(output.parts?.[0] ?? output.file, "", "x");
  for (let n = 1; n <= pdf.numPages; n++) {
    const content = await (await pdf.getPage(n)).getTextContent();
    const found = content.items.some((item) => "str" in item && item.str.includes(word));
    if (found !== onPages.includes(n)) throw new Error(`Page ${n}: found=${found}`);
  }
  await task.destroy();
};

const png = "iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGP4z8DAwPAfAAcAAf9+CLHQAAAAAElFTkSuQmCC";
const picture = { name: "logo.png", blob: new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))]) };

const samples = async (): Promise<Sample[]> => {
  const doc = await makePdf("a.pdf", ["One", "Two"]);
  const files = { files: [doc] };
  return [
    { name: "stamps every page", inputs: files, expect: says("DRAFT", [1, 2]) },
    { name: "stamps chosen pages in a corner", inputs: files, options: { pages: "2", position: "top-right", size: 20 }, expect: says("DRAFT", [2]) },
    { name: "tiles the text", inputs: files, options: { position: "tiled", text: "COPY", size: 20 }, expect: says("COPY", [1, 2]) },
    { name: "uses a picture instead", inputs: { files: [doc, picture] }, expect: says("DRAFT", []) },
    { name: "stamps several files", inputs: { files: [doc, doc] }, expect: says("DRAFT", [1, 2]) },
    { name: "needs text or a picture", inputs: files, options: { text: " " }, error: "invalid_input" },
    { name: "rejects letters the font lacks", inputs: files, options: { text: "草稿" }, error: "invalid_input" },
    { name: "needs a PDF", inputs: { files: [picture] }, error: "invalid_input" },
  ];
};
export default samples;
