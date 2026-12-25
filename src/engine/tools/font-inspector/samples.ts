import { zlibSync } from "fflate";
import type { Output, Sample } from "../../core/contract";
import { SAMPLE_FONT } from "./sample-font";

const reads = (name: string, font: string | { name: string; blob: Blob }, format: string): Sample => ({
  name,
  inputs: { font },
  expect: (output: Output) => {
    if (output.kind !== "record") throw new Error("Not a record");
    const get = (label: string) => output.rows.find((row) => row.label === label)?.value;
    const found = [get("Family"), get("Format"), get("Characters"), get("Glyphs"), get("Units per em"), get("License")].join("|");
    const wanted = `Sample Sans|${format}|26|27|1000|Free to use for any purpose`;
    if (found !== wanted) throw new Error(found);
  },
});

/** The same font wrapped as WOFF, with each table packed. */
function woff(): { name: string; blob: Blob } {
  const sfnt = Uint8Array.from(atob(SAMPLE_FONT), (c) => c.charCodeAt(0));
  const view = new DataView(sfnt.buffer);
  const count = view.getUint16(4);
  const tables = Array.from({ length: count }, (_, i) => {
    const at = 12 + i * 16;
    const [offset, length] = [view.getUint32(at + 8), view.getUint32(at + 12)];
    const plain = sfnt.slice(offset, offset + length);
    const packed = zlibSync(plain);
    return { tag: sfnt.slice(at, at + 4), length, data: packed.length < length ? packed : plain };
  });
  const out = new Uint8Array(44 + count * 20 + tables.reduce((sum, t) => sum + t.data.length, 0));
  const head = new DataView(out.buffer);
  out.set([0x77, 0x4f, 0x46, 0x46]);
  head.setUint16(12, count);
  let offset = 44 + count * 20;
  for (const [i, { tag, length, data }] of tables.entries()) {
    const at = 44 + i * 20;
    out.set(tag, at);
    head.setUint32(at + 4, offset);
    head.setUint32(at + 8, data.length);
    head.setUint32(at + 12, length);
    out.set(data, offset);
    offset += data.length;
  }
  return { name: "a.woff", blob: new Blob([out]) };
}

const file = (bytes: number[] | string) => ({ name: "a.ttf", blob: new Blob([typeof bytes === "string" ? bytes : new Uint8Array(bytes)]) });

const samples: Sample[] = [
  reads("Base64 text", SAMPLE_FONT, "TrueType (TTF)"),
  reads("WOFF file", woff(), "WOFF"),
  { name: "WOFF2", inputs: { font: file("wOF2 and more bytes") }, error: "unsupported_format" },
  { name: "not a font", inputs: { font: file("hello, this is text") }, error: "unsupported_format" },
  { name: "cut off", inputs: { font: file([0, 1, 0, 0, 0, 9, 0, 0, 0, 0, 0, 0]) }, error: "invalid_input" },
  { name: "words", inputs: { font: "not base64!" }, error: "invalid_input" },
  { name: "empty", inputs: { font: "" }, error: "invalid_input" },
];
export default samples;
