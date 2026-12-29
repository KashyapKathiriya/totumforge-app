/** Writes a Word document from blocks: headings, styled text, lists, tables, pictures and page breaks. */
import { strToU8, zipSync, type Zippable } from "fflate";
import type { Block, Span } from "./html-blocks";
import { imageSize } from "./png";
import { XML_HEAD, xmlText } from "./xml-text";

const NS =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml";
export const DOCX_TYPE = `${TYPE}.document`;

const heading = (level: number, size: number) =>
  `<w:style w:type="paragraph" w:styleId="Heading${level}"><w:name w:val="heading ${level}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="${level - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr></w:style>`;
const STYLES = `<w:styles ${NS}><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:after="160" w:line="259" w:lineRule="auto"/></w:pPr><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr></w:style>${[32, 28, 24, 22, 22, 22].map((size, i) => heading(i + 1, size)).join("")}<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="40"/></w:pPr></w:style><w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="567"/></w:pPr><w:rPr><w:i/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="19"/></w:rPr></w:style><w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map((side) => `<w:${side} w:val="single" w:sz="4" w:color="BFBFBF"/>`).join("")}</w:tblBorders><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`;

/** Nine levels each of a bulleted list (1) and a numbered one (2). */
const level = (i: number, format: string, text: string) =>
  `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${format}"/><w:lvlText w:val="${text}"/><w:pPr><w:ind w:left="${720 * (i + 1)}" w:hanging="360"/></w:pPr></w:lvl>`;
const LEVELS = [...Array(9).keys()];

const EMU = 12700;

export interface DocxOptions {
  /** Page size in points. A4 when not given. */
  page?: [number, number];
}

export function writeDocx(blocks: Block[], { page = [595.28, 841.89] }: DocxOptions = {}): Uint8Array<ArrayBuffer> {
  const margin = Math.min(72, page[0] / 8);
  const room = page[0] - margin * 2;
  const rels: string[] = [];
  const media: Zippable = {};
  const link = (type: string, target: string, external = false) => {
    const id = `rId${rels.length + 3}`;
    rels.push(`<Relationship Id="${id}" Type="${REL}/${type}" Target="${xmlText(target)}"${external ? ' TargetMode="External"' : ""}/>`);
    return id;
  };

  const run = ({ text, b, i, strike, code, href }: Span, bold = false) => {
    if (text === "\n") return "<w:r><w:br/></w:r>";
    const props = `${code ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>' : ""}${b || bold ? "<w:b/>" : ""}${i ? "<w:i/>" : ""}${strike ? "<w:strike/>" : ""}${href ? '<w:color w:val="0563C1"/><w:u w:val="single"/>' : ""}`;
    const body = text
      .split("\n")
      .map((line) =>
        line
          .split("\t")
          .map((part) => `<w:t xml:space="preserve">${xmlText(part)}</w:t>`)
          .join("<w:tab/>"),
      )
      .join("<w:br/>");
    return `<w:r>${props && `<w:rPr>${props}</w:rPr>`}${body}</w:r>`;
  };
  const runs = (spans: Span[], bold = false) =>
    spans
      .map((span) => {
        const xml = run(span, bold);
        return span.href && /^(https?:|mailto:)/i.test(span.href) ? `<w:hyperlink r:id="${link("hyperlink", span.href, true)}">${xml}</w:hyperlink>` : xml;
      })
      .join("");
  const paragraph = (inner: string, props = "") => `<w:p>${props && `<w:pPr>${props}</w:pPr>`}${inner}</w:p>`;

  let pictures = 0;
  const picture = (block: Extract<Block, { type: "image" }>) => {
    const match = /^data:image\/(png|jpe?g|gif);base64,(.*)$/is.exec(block.src);
    if (!match) return block.alt ? paragraph(run({ text: `[Picture: ${block.alt}]`, i: true })) : "";
    const bytes = Uint8Array.from(atob(match[2].replace(/\s/g, "")), (c) => c.charCodeAt(0));
    const pixels = imageSize(bytes);
    if (!pixels) return "";
    // Pixels are taken as 96 to the inch when the source gives no size.
    let [w, h] = block.width && block.height ? [block.width, block.height] : [pixels[0] * 0.75, pixels[1] * 0.75];
    const scale = Math.min(1, room / w, (page[1] - margin * 2) / h);
    [w, h] = [Math.max(1, Math.round(w * scale * EMU)), Math.max(1, Math.round(h * scale * EMU))];
    const n = ++pictures;
    const extension = match[1].toLowerCase() === "jpg" ? "jpeg" : match[1].toLowerCase();
    media[`word/media/image${n}.${extension}`] = [bytes, { level: 0 }];
    const id = link("image", `media/image${n}.${extension}`);
    return paragraph(
      `<w:r><w:drawing><wp:inline><wp:extent cx="${w}" cy="${h}"/><wp:docPr id="${n}" name="Picture ${n}" descr="${xmlText(block.alt)}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="image${n}.${extension}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`,
    );
  };

  const table = ({ rows, header }: Extract<Block, { type: "table" }>) => {
    const columns = Math.max(1, ...rows.map((row) => row.length));
    const width = Math.floor((room * 20) / columns);
    const body = rows
      .map(
        (row, r) =>
          `<w:tr>${[...Array(columns).keys()]
            .map((c) => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/></w:tcPr>${paragraph(runs(row[c] ?? [], header && r === 0), '<w:spacing w:after="0"/>')}</w:tc>`)
            .join("")}</w:tr>`,
      )
      .join("");
    return `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="${width * columns}" w:type="dxa"/></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${width}"/>`.repeat(columns)}</w:tblGrid>${body}</w:tbl>${paragraph("")}`;
  };

  // Each numbered list starts again at its own first number.
  const lists: string[] = [];
  let ordered = 0;
  let breakNext = false;
  const body = blocks
    .map((block, index) => {
      if (block.type === "page") {
        breakNext = true;
        return "";
      }
      const first = breakNext ? "<w:pageBreakBefore/>" : "";
      const before = breakNext && (block.type === "table" || block.type === "image") ? paragraph('<w:r><w:br w:type="page"/></w:r>') : "";
      breakNext = false;
      const align = "align" in block && block.align ? `<w:jc w:val="${block.align}"/>` : "";
      if (block.type === "heading") return paragraph(runs(block.spans), `<w:pStyle w:val="Heading${block.level}"/>${first}${align}`);
      if (block.type === "paragraph") return paragraph(runs(block.spans), `${block.quote ? '<w:pStyle w:val="Quote"/>' : ""}${first}${align}`);
      if (block.type === "item") {
        let num = 1;
        const start = /^(\d+)/.exec(block.marker);
        if (start) {
          const last = blocks[index - 1];
          if (!ordered || last?.type !== "item") {
            ordered = lists.length + 3;
            lists.push(`<w:num w:numId="${ordered}"><w:abstractNumId w:val="2"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="${start[1]}"/></w:lvlOverride></w:num>`);
          }
          num = ordered;
        }
        return paragraph(
          runs(block.spans),
          `<w:pStyle w:val="ListParagraph"/>${first}<w:numPr><w:ilvl w:val="${Math.min(8, block.depth)}"/><w:numId w:val="${num}"/></w:numPr>`,
        );
      }
      if (block.type === "code")
        return block.text
          .split("\n")
          .map((line, i) => paragraph(run({ text: line }), `<w:pStyle w:val="Code"/>${i ? "" : first}`))
          .join("");
      if (block.type === "table") return before + table(block);
      if (block.type === "image") return before + picture(block);
      return paragraph("", `${first}<w:pBdr><w:bottom w:val="single" w:sz="6" w:color="BFBFBF"/></w:pBdr>`);
    })
    .join("");

  const twips = (points: number) => Math.round(points * 20);
  const section = `<w:sectPr><w:pgSz w:w="${twips(page[0])}" w:h="${twips(page[1])}"${page[0] > page[1] ? ' w:orient="landscape"' : ""}/><w:pgMar w:top="${twips(margin)}" w:right="${twips(margin)}" w:bottom="${twips(margin)}" w:left="${twips(margin)}" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>`;
  const override = (part: string, kind: string) => `<Override PartName="/word/${part}.xml" ContentType="${TYPE}.${kind}+xml"/>`;
  const parts: Record<string, string> = {
    "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/>${override("document", "document.main")}${override("styles", "styles")}${override("numbering", "numbering")}</Types>`,
    "_rels/.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/_rels/document.xml.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${REL}/numbering" Target="numbering.xml"/>${rels.join("")}</Relationships>`,
    "word/styles.xml": STYLES,
    "word/numbering.xml": `<w:numbering ${NS}><w:abstractNum w:abstractNumId="1">${LEVELS.map((i) => level(i, "bullet", "•")).join("")}</w:abstractNum><w:abstractNum w:abstractNumId="2">${LEVELS.map((i) => level(i, "decimal", `%${i + 1}.`)).join("")}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="2"/></w:num>${lists.join("")}</w:numbering>`,
    "word/document.xml": `<w:document ${NS}><w:body>${body}${section}</w:body></w:document>`,
  };
  return zipSync({
    ...Object.fromEntries(Object.entries(parts).map(([path, xml]) => [path, strToU8(XML_HEAD + xml)])),
    ...media,
  }) as Uint8Array<ArrayBuffer>;
}
