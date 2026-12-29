import { writeDocx } from "../../core/docx-write";
import { dataUrl } from "../../core/ooxml";
import { encodePng } from "../../core/png";

const square = (color: number[]) => {
  const pixels = new Uint8Array(32 * 32 * 3);
  for (let i = 0; i < 32 * 32; i++) pixels.set(color, i * 3);
  return dataUrl(encodePng(pixels, 32, 32, 3), "image/png");
};

export const sampleFiles = async () => [
  {
    name: "brochure.docx",
    type: "application/zip",
    blob: new Blob([
      writeDocx([
        { type: "image", src: square([37, 99, 235]), alt: "Blue" },
        { type: "image", src: square([217, 119, 6]), alt: "Amber" },
      ]),
    ]),
  },
];
