import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { imageMatrix, orientation } from "./layout";

const png = "iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGP4z8DAwPAfAAcAAf9+CLHQAAAAAElFTkSuQmCC";
const bytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
/** Only the headers of a 40 by 20 JPEG, which is all that goes into the size. */
const jpeg = (turn: number) =>
  new Uint8Array([
    0xff,
    0xd8,
    0xff,
    0xe1,
    0,
    34,
    0x45,
    0x78,
    0x69,
    0x66,
    0,
    0,
    0x4d,
    0x4d,
    0,
    42,
    0,
    0,
    0,
    8,
    0,
    1,
    0x01,
    0x12,
    0,
    3,
    0,
    0,
    0,
    1,
    0,
    turn,
    0,
    0,
    0,
    0,
    0,
    0,
    0xff,
    0xc0,
    0,
    17,
    8,
    0,
    20,
    0,
    40,
    3,
    1,
    0x22,
    0,
    2,
    0x11,
    1,
    3,
    0x11,
    1,
    0xff,
    0xd9,
  ]);

const sizes =
  (...wanted: string[]) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const pdf = await PDFDocument.load(await output.file.blob.arrayBuffer());
    const found = pdf.getPages().map((page) => `${Math.round(page.getWidth())}x${Math.round(page.getHeight())}`);
    if (found.join() !== wanted.join()) throw new Error(`Unexpected sizes: ${found}`);
  };

const file = (name: string, data: Uint8Array) => ({ name, blob: new Blob([data as Uint8Array<ArrayBuffer>]) });

const samples = (): Sample[] => {
  const picture = file("a.png", bytes(png));
  return [
    { name: "puts each picture on A4, turned to suit", inputs: { files: [picture, picture] }, expect: sizes("842x595", "842x595") },
    {
      name: "keeps portrait when asked",
      inputs: { files: [picture] },
      options: { orientation: "portrait", size: "letter" },
      expect: sizes("612x792"),
    },
    {
      name: "sizes the page to the picture",
      inputs: { files: [file("b.jpg", jpeg(1))] },
      options: { size: "image", margin: 0 },
      expect: sizes("30x15"),
    },
    { name: "honors the camera turn", inputs: { files: [file("b.jpg", jpeg(6))] }, options: { size: "image", margin: 0 }, expect: sizes("15x30") },
    {
      name: "reads the turn and places it",
      inputs: { files: [picture] },
      expect: () => {
        if (orientation(jpeg(8)) !== 8) throw new Error("Wrong turn");
        // Turned right: the stored lower left corner ends up at the upper left.
        const [, , , , x, y] = imageMatrix(6, 0, 0, 10, 20);
        if (x !== 0 || y !== 20) throw new Error(`Wrong corner ${x} ${y}`);
      },
    },
    { name: "rejects a damaged picture", inputs: { files: [file("c.png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2]))] }, error: "invalid_input" },
    { name: "rejects another kind of file", inputs: { files: [{ name: "a.txt", blob: new Blob(["hello"]) }] }, error: "unsupported_format" },
    { name: "needs a picture", inputs: { files: [] }, error: "invalid_input" },
  ];
};
export default samples;
