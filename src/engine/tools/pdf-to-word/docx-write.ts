import { strToU8, zipSync } from "fflate";
import { escapeXml } from "../../core/svg-doc";

export interface Paragraph {
  text: string;
  /** 0 for running text, 1 or 2 for headings. */
  level: number;
  /** Starts a new page. */
  breakBefore?: boolean;
}

/** Characters XML cannot hold, which a damaged PDF can produce. */
const clean = (text: string) => escapeXml(text.replace(/[^\t\n\r -퟿-�\u{10000}-\u{10FFFF}]/gu, ""));

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const style = (id: string, name: string, halfPoints: number, level: number) =>
  `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="${level}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${halfPoints}"/></w:rPr></w:style>`;

const PARTS = {
  "[Content_Types].xml":
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
  "_rels/.rels":
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  "word/_rels/document.xml.rels":
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
  "word/styles.xml": `<w:styles ${W}><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:after="160" w:line="259" w:lineRule="auto"/></w:pPr><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr></w:style>${style("Heading1", "heading 1", 32, 0)}${style("Heading2", "heading 2", 26, 1)}</w:styles>`,
};

export function writeDocx(paragraphs: Paragraph[]): Uint8Array<ArrayBuffer> {
  const body = paragraphs
    .map(({ text, level, breakBefore }) => {
      const props = (level ? `<w:pStyle w:val="Heading${level}"/>` : "") + (breakBefore ? "<w:pageBreakBefore/>" : "");
      return `<w:p>${props && `<w:pPr>${props}</w:pPr>`}<w:r><w:t xml:space="preserve">${clean(text)}</w:t></w:r></w:p>`;
    })
    .join("");
  const parts = { ...PARTS, "word/document.xml": `<w:document ${W}><w:body>${body}</w:body></w:document>` };
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return zipSync(Object.fromEntries(Object.entries(parts).map(([path, xml]) => [path, strToU8(head + xml)]))) as Uint8Array<ArrayBuffer>;
}
