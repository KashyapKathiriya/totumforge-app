/** Blocks as editable slides: a new slide at each top heading or page break, and when one fills up. */
import type { Zippable } from "fflate";
import { plainText, type Block, type Span } from "./html-blocks";
import { box, NS, packPptx, rels, TREE } from "./pptx-package";
import { xmlText } from "./xml-text";

const [WIDTH, HEIGHT] = [960, 540];
/** Lines of body text that fit on a slide. */
const MOST_LINES = 12;

interface Line {
  spans: Span[];
  indent: number;
  bullet: string;
}
interface Slide {
  title: Span[];
  lines: Line[];
  /** A table has a slide of its own, under the heading it followed. */
  table?: Span[][][];
}

function slidesOf(blocks: Block[], fallback: string): Slide[] {
  const slides: Slide[] = [];
  let slide: Slide | null = null;
  let used = 0;
  const open = (title: Span[]) => {
    used = 0;
    slides.push((slide = { title, lines: [] }));
  };
  const add = (spans: Span[], indent = 0, bullet = "") => {
    const length = Math.max(1, Math.ceil(plainText(spans).length / 80));
    if (!slide) open([{ text: fallback }]);
    else if (used + length > MOST_LINES && used) open(slide.title);
    slide!.lines.push({ spans, indent, bullet });
    used += length;
  };
  for (const block of blocks) {
    if (block.type === "page") slide = null;
    else if (block.type === "heading" && block.level <= 2) open(block.spans);
    else if (block.type === "heading") add(block.spans.map((span) => ({ ...span, b: true })));
    else if (block.type === "paragraph") add(block.spans);
    else if (block.type === "item") add(block.spans, block.depth, /\d/.test(block.marker) ? block.marker : "•");
    else if (block.type === "code") for (const line of block.text.split("\n")) add([{ text: line }]);
    else if (block.type === "table") {
      // Long tables go on to further slides, each starting with the first row again.
      const title = slide ? (slide as Slide).title : [{ text: fallback }];
      const [first, ...rest] = block.rows;
      for (let at = 0; at === 0 || at < rest.length; at += MOST_LINES - 1) {
        const current = slide as Slide | null;
        if (!current || current.lines.length || current.table) open(title);
        slide!.table = [first ?? [], ...rest.slice(at, at + MOST_LINES - 1)];
      }
      slide = null;
    }
  }
  return slides.length ? slides : [{ title: [{ text: fallback }], lines: [] }];
}

const runs = (spans: Span[], size: number) =>
  spans
    .map((span) =>
      span.text === "\n"
        ? "<a:br/>"
        : `<a:r><a:rPr lang="en-US" sz="${size}" b="${span.b ? 1 : 0}" i="${span.i ? 1 : 0}" dirty="0"/><a:t>${xmlText(span.text)}</a:t></a:r>`,
    )
    .join("");

function tableShape(rows: Span[][][]): string {
  const columns = Math.max(1, ...rows.map((row) => row.length));
  const width = Math.floor(((WIDTH - 96) * 12700) / columns);
  const cell = (spans: Span[]) => `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p>${runs(spans, 1600)}</a:p></a:txBody><a:tcPr/></a:tc>`;
  const body = rows.map((row) => `<a:tr h="370840">${Array.from({ length: columns }, (_, i) => cell(row[i] ?? [])).join("")}</a:tr>`).join("");
  return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="4" name="Table"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="609600" y="1625600"/><a:ext cx="${width * columns}" cy="${370840 * rows.length}"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1" bandRow="1"/><a:tblGrid>${`<a:gridCol w="${width}"/>`.repeat(columns)}</a:tblGrid>${body}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
}

export function writePptx(blocks: Block[], title: string): Uint8Array<ArrayBuffer> {
  const files: Record<string, string> = {};
  const media: Zippable = {};
  const slides = slidesOf(blocks, title);
  slides.forEach((slide, n) => {
    const shape = (id: number, place: string, type: string, body: string) =>
      `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${type} ${id}"/><p:cNvSpPr/><p:nvPr><p:ph type="${type}"/></p:nvPr></p:nvSpPr><p:spPr>${place}</p:spPr><p:txBody><a:bodyPr><a:normAutofit/></a:bodyPr><a:lstStyle/>${body}</p:txBody></p:sp>`;
    const lines = slide.lines
      .map(
        ({ spans, indent, bullet }) =>
          `<a:p><a:pPr marL="${(indent + (bullet ? 1 : 0)) * 285750}" indent="${bullet ? -285750 : 0}">${bullet === "•" ? '<a:buChar char="•"/>' : bullet ? '<a:buAutoNum type="arabicPeriod"/>' : "<a:buNone/>"}</a:pPr>${runs(spans, 1800)}</a:p>`,
      )
      .join("");
    files[`ppt/slides/slide${n + 1}.xml`] =
      `<p:sld ${NS}><p:cSld><p:spTree>${TREE}${shape(2, box(48, 32, WIDTH - 96, 76), "title", `<a:p>${runs(slide.title, 3200)}</a:p>`)}${lines ? shape(3, box(48, 128, WIDTH - 96, HEIGHT - 160), "body", lines) : ""}${slide.table ? tableShape(slide.table) : ""}</p:spTree></p:cSld></p:sld>`;
    files[`ppt/slides/_rels/slide${n + 1}.xml.rels`] = rels([["slideLayout", "../slideLayouts/slideLayout1.xml"]]);
  });
  return packPptx(files, media, slides.length, WIDTH, HEIGHT);
}
