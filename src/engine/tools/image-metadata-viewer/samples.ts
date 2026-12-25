import type { Output, Sample } from "../../core/contract";

const ascii = (text: string) => [...text].map((letter) => letter.charCodeAt(0));
const xmp = ascii(
  'http://ns.adobe.com/xap/1.0/\0<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF><rdf:Description xmp:CreatorTool="Editor"><dc:creator><rdf:Seq><rdf:li>Asha Rao</rdf:li></rdf:Seq></dc:creator></rdf:Description></rdf:RDF></x:xmpmeta>',
);
const jpeg = (...app: number[]) =>
  new Uint8Array([0xff, 0xd8, ...app, 0xff, 0xc0, 0, 11, 8, 0, 20, 0, 30, 1, 1, 0x11, 0, 0xff, 0xda, 0, 5, 1, 2, 3, 0x11, 0xff, 0xd9]);
const given = (bytes: Uint8Array<ArrayBuffer>) => ({ files: [{ name: "photo.jpg", blob: new Blob([bytes]) }] });
const has =
  (...wanted: [string, string][]) =>
  (output: Output) => {
    if (output.kind !== "record") throw new Error("Expected a record");
    for (const [label, value] of wanted)
      if (!output.rows.some((row) => row.label === label && row.value === value))
        throw new Error(`No ${label} = ${value} in ${JSON.stringify(output.rows)}`);
  };

const samples: Sample[] = [
  {
    name: "reads XMP",
    inputs: given(jpeg(0xff, 0xe1, (xmp.length + 2) >> 8, (xmp.length + 2) & 0xff, ...xmp)),
    expect: has(["XMP: xmp:CreatorTool", "Editor"], ["XMP: dc:creator", "Asha Rao"], ["Type", "image/jpeg"]),
  },
  { name: "reads a plain picture", inputs: given(jpeg()), expect: has(["Image: Image Width", "30px"]) },
  { name: "rejects text", inputs: given(new Uint8Array(ascii("hello"))), error: "unsupported_format" },
  { name: "rejects an empty file", inputs: given(new Uint8Array()), error: "unsupported_format" },
];
export default samples;
