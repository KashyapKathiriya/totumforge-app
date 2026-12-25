import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";

const base = { number: "R-0042", date: "2027-01-08", client: "Meera Nair", items: "Beeswax polish,2,8.50\nSanding block,1,4", notes: "Thank you." };
const made =
  (fact: string, width = 595) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    if (!output.facts.includes(fact)) throw new Error(output.facts.join(" | "));
    const page = (await PDFDocument.load(await output.file.blob.arrayBuffer())).getPage(0);
    if (Math.round(page.getWidth()) !== width) throw new Error(`Width ${page.getWidth()}`);
  };

const samples: Sample[] = [
  { name: "a receipt", inputs: base, expect: made("Total $21.00") },
  { name: "with tax on a roll", inputs: base, options: { paper: "roll", tax: "5" }, expect: made("Total $22.05", 227) },
  {
    name: "a packing slip has no prices",
    inputs: { ...base, items: "Beeswax polish,2\nSanding block" },
    options: { kind: "packing" },
    expect: made("3 to pack"),
  },
  { name: "reads an invoice's item list", inputs: base, options: { kind: "packing" }, expect: made("3 to pack") },
  { name: "a packing slip needs an address", inputs: { ...base, client: "" }, options: { kind: "packing" }, error: "invalid_input" },
  { name: "a receipt needs prices", inputs: { ...base, items: "Polish,2" }, error: "invalid_input" },
  { name: "rejects a bad date", inputs: { ...base, date: "2027-02-30" }, error: "invalid_input" },
  { name: "rejects a bad currency", inputs: base, options: { currency: "dollars" }, error: "invalid_input" },
];
export default samples;
