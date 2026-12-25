import type { Output, Sample } from "../../core/contract";
import { addExif, makeExif } from "./exif";

const ascii = (text: string) => [...text].map((letter) => letter.charCodeAt(0));
/** A file with the right structure and no real picture, which is all that this tool looks at. */
const segment = (marker: number, data: number[]) => [0xff, marker, (data.length + 2) >> 8, (data.length + 2) & 0xff, ...data];
const SCAN = [...segment(0xda, [1, 2, 3]), 0x11, 0xff, 0x00, 0x22, 0xff, 0xd0, 0x33, 0xff, 0xd9];
const FRAME = segment(0xc0, [8, 0, 20, 0, 30, 1, 0, 0, 0]);
const JFIF = segment(0xe0, ascii("JFIF\0"));
const PROFILE = segment(0xe2, ascii("ICC_PROFILE\0abc"));
const jpeg = (...extra: number[][]) => new Uint8Array([0xff, 0xd8, ...JFIF, ...extra.flat(), ...FRAME, ...SCAN]);

const block = (name: string, data: number[] = []) => [0, 0, 0, data.length, ...ascii(name), ...data, 0, 0, 0, 0];
const png = (...extra: number[][]) =>
  new Uint8Array([
    0x89,
    0x50,
    0x4e,
    0x47,
    13,
    10,
    26,
    10,
    ...block("IHDR", [0, 0, 0, 30, 0, 0, 0, 20, 8, 2, 0, 0, 0]),
    ...extra.flat(),
    ...block("IDAT", [1, 2]),
    ...block("IEND"),
  ]);
const riff = (name: string, data: number[]) => [...ascii(name), data.length, 0, 0, 0, ...data, ...(data.length % 2 ? [0] : [])];
const webp = (...blocks: number[][]) => {
  const body = [...ascii("WEBP"), ...blocks.flat()];
  return new Uint8Array([...ascii("RIFF"), body.length & 0xff, body.length >> 8, 0, 0, ...body]);
};

const given = (bytes: Uint8Array<ArrayBuffer>) => ({ files: [{ name: "photo.bin", blob: new Blob([bytes]) }] });
const gives = (wanted: Uint8Array, fact: string) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  const bytes = new Uint8Array(await output.file.blob.arrayBuffer());
  if (bytes.join() !== wanted.join()) throw new Error(`Expected ${wanted}\ngot ${bytes}`);
  if (output.facts.at(-1) !== fact) throw new Error(`Unexpected: ${output.facts.at(-1)}`);
};
const SIDEWAYS = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0];
const VP8 = [0, 0, 0, 0x9d, 1, 0x2a, 30, 0, 20, 0];

const samples: Sample[] = [
  {
    name: "removes location and camera from a JPEG",
    inputs: given(addExif(jpeg(segment(0xe1, ascii("http://ns.adobe.com/xap")), segment(0xfe, ascii("hi"))), makeExif(1))),
    expect: gives(jpeg(), "Removed: location, camera details, editing and author details, comments"),
  },
  {
    name: "keeps the direction of a photo",
    inputs: given(addExif(jpeg(), makeExif(6))),
    expect: gives(addExif(jpeg(), new Uint8Array(SIDEWAYS)), "Removed: location, camera details"),
  },
  {
    name: "removes what is hidden behind a JPEG",
    inputs: given(new Uint8Array([...jpeg(), 1, 2, 3])),
    expect: gives(jpeg(), "Removed: hidden extra data"),
  },
  { name: "keeps the color profile", inputs: given(jpeg(PROFILE)), expect: gives(jpeg(PROFILE), "Nothing to remove") },
  { name: "can remove the color profile", inputs: given(jpeg(PROFILE)), options: { color: false }, expect: gives(jpeg(), "Removed: color profile") },
  {
    name: "cleans a PNG",
    inputs: given(png(block("tEXt", ascii("Author\0me")), block("gAMA", [0, 0, 0, 1]), block("tIME", [1]))),
    expect: gives(png(block("gAMA", [0, 0, 0, 1])), "Removed: editing and author details, date"),
  },
  {
    name: "cleans a WebP",
    inputs: given(
      webp(riff("VP8X", [0x0c, 0, 0, 0, 29, 0, 0, 19, 0, 0]), riff("VP8 ", VP8), riff("EXIF", [...makeExif(1)]), riff("XMP ", [1, 2, 3])),
    ),
    expect: gives(
      webp(riff("VP8X", [0, 0, 0, 0, 29, 0, 0, 19, 0, 0]), riff("VP8 ", VP8)),
      "Removed: location, camera details, editing and author details",
    ),
  },
  { name: "rejects a cut file", inputs: given(jpeg().slice(0, 14)), error: "invalid_input" },
  { name: "rejects another type", inputs: given(new Uint8Array(ascii("GIF89a"))), error: "unsupported_format" },
];
export default samples;
