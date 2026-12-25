import type { Output, Sample } from "../../core/contract";

const gives = (names: string, fact?: string) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  const parts = output.parts ?? [output.file];
  if (parts.map((part) => part.name).join() !== names) throw new Error(parts.map((part) => part.name).join());
  for (const part of parts) if (!(await part.blob.text()).startsWith("<svg width=")) throw new Error("Not an SVG with a size");
  if (fact && !output.facts.includes(fact)) throw new Error(output.facts.join());
};

const samples: Sample[] = [
  { name: "Code 128", inputs: { text: "WORKSHOP-0042" }, expect: gives("code128-WORKSHOP-0042.svg") },
  {
    name: "adds an EAN-13 check digit",
    inputs: { text: "400638133393" },
    options: { type: "ean13" },
    expect: gives("ean13-4006381333931.svg", "Check digit 1 added"),
  },
  {
    name: "adds a UPC-A check digit",
    inputs: { text: "03600029145" },
    options: { type: "upca" },
    expect: gives("upca-036000291452.svg", "Check digit 2 added"),
  },
  { name: "EAN-8", inputs: { text: "9638507" }, options: { type: "ean8" }, expect: gives("ean8-96385074.svg") },
  { name: "UPC-E", inputs: { text: "0425261" }, options: { type: "upce" }, expect: gives("upce-04252614.svg") },
  { name: "ITF-14", inputs: { text: "1001234500001" }, options: { type: "itf14" }, expect: gives("itf14-10012345000017.svg") },
  {
    name: "bulk Data Matrix",
    inputs: { text: "Shelf 1\n\nShelf 2" },
    options: { type: "datamatrix" },
    expect: gives("datamatrix-Shelf 1.svg,datamatrix-Shelf 2.svg"),
  },
  { name: "rejects a wrong check digit", inputs: { text: "4006381333932" }, options: { type: "ean13" }, error: "invalid_input" },
  { name: "rejects lower case in Code 39", inputs: { text: "abc" }, options: { type: "code39" }, error: "invalid_input" },
  { name: "rejects nothing", inputs: { text: " \n " }, error: "invalid_input" },
];
export default samples;
