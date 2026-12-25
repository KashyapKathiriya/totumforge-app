import { PDFDocument } from "@cantoo/pdf-lib";
import type { Output, Sample } from "../../core/contract";
import { columnOf, serialDate, showNumber } from "./excel";
import { pack, sampleFiles } from "./sample-files";

const pages = (wanted: number) => async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  const pdf = await PDFDocument.load(await output.file.blob.arrayBuffer());
  if (pdf.getPageCount() !== wanted) throw new Error(`${pdf.getPageCount()} pages`);
};

const R = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const rel = '<?xml version="1.0"?><Relationships><Relationship Id="rId1" Type="x" Target="slides/slide1.xml"/></Relationships>';
const slide = (words: string) =>
  `<?xml version="1.0"?><p:sld><p:cSld><p:spTree><p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="838200" y="365125"/><a:ext cx="10515600" cy="1325563"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:t>${words}</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`;
const deck = {
  "ppt/presentation.xml": `<?xml version="1.0"?><p:presentation ${R}><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
  "ppt/_rels/presentation.xml.rels": rel,
  "ppt/slides/slide1.xml": slide("Workshop plan"),
};

const samples = async (): Promise<Sample[]> => [
  { name: "sets a workbook", inputs: { files: await sampleFiles() }, expect: pages(1) },
  { name: "sets slides", inputs: { files: [{ name: "plan.pptx", blob: new Blob([pack(deck)]) }] }, expect: pages(1) },
  { name: "rejects another ZIP", inputs: { files: [{ name: "a.zip", blob: new Blob([pack({ "a.txt": "x" })]) }] }, error: "unsupported_format" },
  { name: "rejects a text file", inputs: { files: [{ name: "a.xls", blob: new Blob(["hello"]) }] }, error: "unsupported_format" },
  {
    name: "shows dates, percentages and column letters",
    inputs: { files: await sampleFiles() },
    expect: () => {
      const got = [
        serialDate(46023, false),
        serialDate(1, false),
        serialDate(45658.5, false),
        showNumber("0.085", 10, "", false),
        showNumber("1234.5", 4, "", false),
        String(columnOf("AB12")),
      ];
      const wanted = ["2026-01-01", "1900-01-01", "2025-01-01 12:00", "8.50%", "1,234.50", "27"];
      if (got.join() !== wanted.join()) throw new Error(got.join("; "));
    },
  },
];
export default samples;
