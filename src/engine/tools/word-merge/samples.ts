import type { Sample } from "../../core/contract";
import { writeDocx } from "../../core/docx-write";
import { inside } from "../../core/sample-check";
import { sampleFiles } from "./sample-files";

const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpmIQAAAABJRU5ErkJggg==";
const linked = new Blob([
  writeDocx([
    { type: "item", spans: [{ text: "see", href: "https://example.com/two" }], depth: 0, marker: "1.", quote: 0 },
    { type: "image", src: PIXEL, alt: "dot" },
  ]),
]);

const samples = async (): Promise<Sample[]> => {
  const files = await sampleFiles();
  return [
    {
      name: "joins files in order with a page break",
      inputs: { files },
      expect: inside("word/document.xml", ["The bench", 'w:type="page"', "Few and sharp.", "<w:sectPr>"]),
    },
    {
      name: "carries links, pictures and lists",
      inputs: { files: [files[0], { name: "b.docx", blob: linked }] },
      expect: async (output) => {
        await inside("word/_rels/document.xml.rels", ["m1rId", "https://example.com/two", "media/m1-image1.png"])(output);
        await inside("word/document.xml", ['r:id="m1rId', 'r:embed="m1rId', 'w:val="1003"'])(output);
        await inside("word/numbering.xml", ['w:numId="1003"'])(output);
      },
    },
    { name: "needs two files", inputs: { files: [files[0]] }, error: "invalid_input" },
  ];
};
export default samples;
