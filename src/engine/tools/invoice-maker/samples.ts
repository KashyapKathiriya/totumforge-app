import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";

const base = {
  number: "INV-2027-014",
  date: "2027-01-08",
  due: "2027-01-22",
  client: "Meera Nair\n4 Lake Road\nPune 411001",
  items: "Oak wall shelf,2,45.00\nFitting and finishing,3.5,20",
  notes: "",
};
const made =
  (total: string, pages = 1) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    if (!output.facts.includes(total)) throw new Error(output.facts.join(" | "));
    const found = (await PDFDocument.load(await output.file.blob.arrayBuffer())).getPageCount();
    if (found !== pages) throw new Error(`${found} pages`);
  };

const samples: Sample[] = [
  { name: "adds up the lines", inputs: base, expect: made("Total $160.00") },
  {
    name: "a price with parts of a cent",
    inputs: { ...base, items: "Label,1000,0.0125\nTag,3,0.1" },
    options: { discount: "10", tax: "7.5" },
    expect: made("Total $12.38"),
  },
  { name: "discount before tax", inputs: base, options: { tax: "18", discount: "10" }, expect: made("Total $169.92") },
  { name: "a rate for one line", inputs: { ...base, items: "A,1,100,5\nB,1,100" }, options: { tax: "10" }, expect: made("Total $215.00") },
  { name: "spells signs the font lacks", inputs: base, options: { currency: "inr" }, expect: made("Total INR 160.00") },
  { name: "no cents for yen", inputs: { ...base, items: "A,3,500" }, options: { currency: "JPY" }, expect: made("Total ¥1,500") },
  {
    name: "many items run over pages",
    inputs: { ...base, items: Array.from({ length: 80 }, (_, i) => `Part ${i},1,1`).join("\n") },
    options: { sender: "Example Workshop; 12 Example Road; hello@example.com" },
    expect: made("Total $80.00", 3),
  },
  { name: "a quote", inputs: base, options: { kind: "quote" }, expect: made("Total $160.00") },
  { name: "needs items", inputs: { ...base, items: " " }, error: "invalid_input" },
  { name: "rejects a word as price", inputs: { ...base, items: "Shelf,1,lots" }, error: "invalid_input" },
  { name: "rejects letters the font lacks", inputs: { ...base, client: "Ράνια" }, error: "invalid_input" },
  { name: "rejects an early due date", inputs: { ...base, due: "2027-01-01" }, error: "invalid_input" },
];
export default samples;
