import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { monthGrid } from "./month";

const made =
  (pages: number, width = 595) =>
  async (output: Output) => {
    if (output.kind !== "file") throw new Error("Expected a file");
    const pdf = await PDFDocument.load(await output.file.blob.arrayBuffer());
    if (pdf.getPageCount() !== pages || Math.round(pdf.getPage(0).getWidth()) !== width)
      throw new Error(`${pdf.getPageCount()} pages, ${pdf.getPage(0).getWidth()} wide`);
  };

const samples: Sample[] = [
  { name: "squared paper", expect: made(1) },
  { name: "dots on three sheets", options: { kind: "dots", pages: 3 }, expect: made(3) },
  { name: "ruled, turned", options: { kind: "lines", turn: "landscape" }, expect: made(1, 842) },
  { name: "music", options: { kind: "music", paper: "letter" }, expect: made(1, 612) },
  { name: "one month", options: { kind: "calendar", year: "2027", month: "2" }, expect: made(1) },
  { name: "a whole year", options: { kind: "calendar", year: "2027", wholeYear: true }, expect: made(12) },
  {
    name: "February 2027 starts on a Monday",
    expect: () => {
      const weeks = monthGrid(2027, 2, true);
      if (weeks.length !== 4 || weeks[0][0] !== 1 || weeks[3][6] !== 28) throw new Error(JSON.stringify(weeks));
      if (monthGrid(2027, 2, false)[0][1] !== 1) throw new Error("Sunday start");
    },
  },
  { name: "rejects a strange year", options: { kind: "calendar", year: "soon" }, error: "invalid_input" },
];
export default samples;
