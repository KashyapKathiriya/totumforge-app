import { strToU8, zipSync } from "fflate";

const R = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const rels = (...targets: string[]) =>
  `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${targets.map((target, i) => `<Relationship Id="rId${i + 1}" Type="x" Target="${target}"/>`).join("")}</Relationships>`;
const text = (value: string) => `<c t="inlineStr"><is><t>${value}</t></is></c>`;
const row = (...cells: string[]) => `<row>${cells.join("")}</row>`;

export const pack = (files: Record<string, string>) =>
  zipSync(Object.fromEntries(Object.entries(files).map(([path, value]) => [path, strToU8(value)])), {
    mtime: new Date(2026, 0, 1),
  }) as Uint8Array<ArrayBuffer>;

/** A small workbook with words, numbers, a percentage and a date. */
export async function sampleFiles() {
  const rows = [
    row(text("Board"), text("Price"), text("Waste"), text("Bought")),
    row(text("Oak"), '<c s="1"><v>42.5</v></c>', '<c s="2"><v>0.08</v></c>', '<c s="3"><v>46023</v></c>'),
    row(text("Ash"), '<c s="1"><v>31</v></c>', '<c s="2"><v>0.12</v></c>', '<c s="3"><v>46054</v></c>'),
  ].join("");
  const zip = pack({
    "xl/workbook.xml": `<?xml version="1.0"?><workbook ${R}><sheets><sheet name="Timber" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": rels("worksheets/sheet1.xml"),
    "xl/styles.xml":
      '<?xml version="1.0"?><styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="4"/><xf numFmtId="9"/><xf numFmtId="14"/></cellXfs></styleSheet>',
    "xl/worksheets/sheet1.xml": `<?xml version="1.0"?><worksheet><sheetData>${rows}</sheetData></worksheet>`,
  });
  return [{ name: "timber.xlsx", blob: new Blob([zip]), type: "application/zip" }];
}
