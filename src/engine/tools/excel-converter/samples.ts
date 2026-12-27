import { strToU8, zipSync } from "fflate";
import type { EngineFile, Output, Sample } from "../../core/contract";
import { sampleFiles } from "./sample-files";

const parts = async (output: Output) => {
  if (output.kind !== "file") throw new Error("Expected a file");
  return Promise.all((output.parts ?? [output.file]).map(async (part) => [part.name, await part.blob.text()]));
};
const gives =
  (...wanted: [name: string, text: string][]) =>
  async (output: Output) => {
    const found = await parts(output);
    if (JSON.stringify(found) !== JSON.stringify(wanted)) throw new Error(JSON.stringify(found));
  };

/** A workbook written the way Excel writes one: shared strings, styles, formulas, and the 1904 calendar if asked. */
function excel(date1904 = false): EngineFile {
  const files = {
    "xl/workbook.xml": `<workbook xmlns:r="r"><workbookPr${date1904 ? ' date1904="1"' : ""}/><sheets><sheet name="A &amp; B" sheetId="1" r:id="rId7"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId7" Target="worksheets/sheet1.xml"/></Relationships>',
    "xl/sharedStrings.xml": "<sst><si><t>when</t></si><si><r><t>to</t></r><r><t>tal</t></r><rPh><t>x</t></rPh></si></sst>",
    "xl/styles.xml":
      '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="dd/mm/yyyy\\ hh:mm"/><numFmt numFmtId="165" formatCode="[$£-809]#,##0.00;[Red]\\-0"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/><xf numFmtId="165"/></cellXfs></styleSheet>',
    "xl/worksheets/sheet1.xml":
      '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="3"><c r="A3" s="1"><v>45000</v></c><c r="B3" s="3"><f>1+1</f><v>2</v></c><c r="C3" t="b"><v>1</v></c><c r="D3"><f>A1</f></c></row><row r="4"><c r="A4" s="2"><v>45000.5</v></c><c r="B4" t="inlineStr"><is><t>a,&#10;b</t></is></c></row></sheetData></worksheet>',
  };
  return {
    name: "book.xlsx",
    blob: new Blob([zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)]))) as Uint8Array<ArrayBuffer>]),
  };
}
const csv = (text: string): EngineFile => ({ name: "t.csv", blob: new Blob([text]) });

const samples = async (): Promise<Sample[]> => {
  const [stock] = await sampleFiles();
  const files = { files: [stock] };
  return [
    {
      name: "each sheet becomes a CSV",
      inputs: files,
      expect: gives(
        ["stock Stock.csv", "part,quantity,price,checked\nBar clamp,4,12.5,2026-03-09\nBlock plane,1,48,2026-04-02\n"],
        ["stock Suppliers.csv", "name,city\nAsh & Co,York\n"],
      ),
    },
    {
      name: "one sheet and a range",
      inputs: files,
      options: { sheet: "stock", range: "A2:B3" },
      expect: gives(["stock.csv", "Bar clamp,4\nBlock plane,1\n"]),
    },
    {
      name: "JSON keeps numbers",
      inputs: files,
      options: { sheet: "2", to: "json" },
      expect: gives(["stock.json", '[\n  {\n    "name": "Ash & Co",\n    "city": "York"\n  }\n]\n']),
    },
    {
      name: "reads shared text, dates and formulas",
      inputs: { files: [excel()] },
      expect: gives(["book.csv", 'when,total,\n,,\n2023-03-15,2,TRUE\n2023-03-15 12:00:00,"a,\nb",\n']),
    },
    { name: "knows the 1904 calendar", inputs: { files: [excel(true)] }, options: { range: "A3:A3" }, expect: gives(["book.csv", "2027-03-16\n"]) },
    {
      name: "CSV to a workbook and back",
      inputs: { files: [csv("id,code,when\n1,007,2026-03-09\n")] },
      expect: async (output) => {
        if (output.kind !== "file" || output.file.name !== "t.xlsx") throw new Error("Expected a workbook");
        const { run } = await import("./run");
        const back = await run(
          { files: [output.file] },
          { to: "json", sheet: "", range: "", header: true, bom: false },
          { signal: new AbortController().signal, progress: () => {} },
        );
        await gives(["t.json", '[\n  {\n    "id": 1,\n    "code": "007",\n    "when": "2026-03-09"\n  }\n]\n'])(back);
      },
    },
    { name: "unknown sheet", inputs: files, options: { sheet: "nope" }, error: "invalid_input" },
    { name: "bad range", inputs: files, options: { range: "here" }, error: "invalid_input" },
    { name: "empty range", inputs: files, options: { range: "H9:J10" }, error: "invalid_input" },
    {
      name: "a ZIP that is not a workbook",
      inputs: { files: [{ name: "a.zip", blob: new Blob([zipSync({ "a.txt": strToU8("x") }) as Uint8Array<ArrayBuffer>]) }] },
      error: "invalid_input",
    },
    {
      name: "old xls",
      inputs: { files: [{ name: "a.xls", blob: new Blob([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])]) }] },
      error: "unsupported_format",
    },
    {
      name: "damaged xlsx",
      inputs: { files: [{ name: "a.xlsx", blob: new Blob(["junk"]) }] },
      error: "unsupported_format",
    },
    {
      name: "says when a cell is cut",
      inputs: { files: [{ name: "a.csv", blob: new Blob(["a\n" + "x".repeat(40_000)]) }] },
      options: { to: "xlsx" },
      expect: (output) => {
      if (!("facts" in output) || !output.facts?.join("; ").includes('1 cell cut to 32,767')) throw new Error(JSON.stringify(output));
    },
    },
  ];
};
export default samples;
