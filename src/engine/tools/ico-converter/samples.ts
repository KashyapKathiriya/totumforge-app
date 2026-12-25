import type { Output, Sample } from "../../core/contract";
import { writeIco } from "../../core/ico";
import { encodePng } from "./ico";

/** A 2 × 2 bitmap icon at 32 bits, and at 1 bit with one see-through pixel. */
const dib = (bits: number, palette: number[], rows: number[], mask: number[]) => [
  ...[40, 0, 0, 0, 2, 0, 0, 0, 4, 0, 0, 0, 1, 0, bits, 0],
  ...new Array<number>(24).fill(0),
  ...palette,
  ...rows,
  ...mask,
];
const icon = (...images: number[][]) => {
  const bytes = writeIco(images.map((image) => ({ width: 2, height: 2, png: new Uint8Array(image) })));
  return { files: [{ name: "app.ico", blob: new Blob([bytes]) }] };
};
const RGB32 = dib(32, [], new Array<number>(16).fill(255), new Array<number>(8).fill(0));
const MONO = dib(1, [0, 0, 0, 0, 255, 255, 255, 0], [0x80, 0, 0, 0, 0x40, 0, 0, 0], [0x80, 0, 0, 0, 0, 0, 0, 0]);
const PNG = [...encodePng(2, 2, new Uint8Array(16))];

const gives = (names: string, fact: string) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  const parts = output.parts ?? [output.file];
  if (parts.map((part) => part.name).join() !== names) throw new Error(parts.map((part) => part.name).join());
  for (const part of parts) if (new Uint8Array(await part.blob.arrayBuffer())[1] !== 0x50) throw new Error("Not a PNG");
  if (output.facts[0] !== fact) throw new Error(output.facts[0]);
};

const samples: Sample[] = [
  { name: "reads a PNG entry", inputs: icon(PNG), expect: gives("app-2x2.png", "1 picture inside") },
  { name: "reads bitmap entries", inputs: icon(RGB32, MONO), expect: gives("app-2x2.png,app-2x2-1bit-2.png", "2 pictures inside") },
  {
    name: "rejects a cut icon",
    inputs: { files: [{ name: "a.ico", blob: new Blob([new Uint8Array([0, 0, 1, 0, 3, 0, 1])]) }] },
    error: "invalid_input",
  },
  { name: "rejects a broken bitmap", inputs: icon([1, 2, 3]), error: "invalid_input" },
  { name: "writing needs canvas", inputs: { files: [{ name: "a.png", blob: new Blob(["png"]) }] }, error: "browser_unsupported" },
];
export default samples;
