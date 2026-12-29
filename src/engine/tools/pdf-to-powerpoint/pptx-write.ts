import type { Zippable } from "fflate";
import type { PageContent } from "../../core/pdf-content";
import { rowsOf } from "../../core/pdf-structure";
import { box, NS, packPptx, rels, TREE } from "../../core/pptx-package";
import { xmlText } from "../../core/xml-text";

/** One slide for each page, with a text box for each piece of each line and the pictures where they stood. */
export function writeSlides(pages: PageContent[]): Uint8Array<ArrayBuffer> {
  const files: Record<string, string> = {};
  const media: Zippable = {};
  let pictures = 0;
  // Every slide has one size, so other page sizes are scaled to the first.
  const [width, height] = [pages[0].width, pages[0].height];
  pages.forEach((page, n) => {
    const scale = Math.min(width / page.width, height / page.height);
    const links: [string, string][] = [["slideLayout", "../slideLayouts/slideLayout1.xml"]];
    let id = 2;
    const shapes: string[] = [];
    for (const picture of page.pictures) {
      const name = `image${++pictures}.png`;
      media[`ppt/media/${name}`] = [Uint8Array.from(atob(picture.src.slice(picture.src.indexOf(",") + 1)), (c) => c.charCodeAt(0)), { level: 0 }];
      links.push(["image", `../media/${name}`]);
      shapes.push(
        `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Picture ${id++}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId${links.length}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${box(picture.x * scale, picture.y * scale, picture.width * scale, picture.height * scale)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`,
      );
    }
    for (const row of rowsOf(page.runs))
      for (const piece of row.pieces) {
        const size = Math.min(4000, Math.max(1, piece.size * scale));
        const runs = piece.spans
          .map(
            (span) =>
              `<a:r><a:rPr lang="en-US" sz="${Math.round(size * 100)}" b="${span.b ? 1 : 0}" i="${span.i ? 1 : 0}" dirty="0"/><a:t>${xmlText(span.text)}</a:t></a:r>`,
          )
          .join("");
        // A little spare width, because another font may set the same words wider.
        shapes.push(
          `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Text ${id++}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${box(piece.x * scale, (row.y - piece.size) * scale, (piece.end - piece.x) * scale * 1.08 + 4, size * 1.3)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0"/><a:lstStyle/><a:p>${runs}</a:p></p:txBody></p:sp>`,
        );
      }
    files[`ppt/slides/slide${n + 1}.xml`] = `<p:sld ${NS}><p:cSld><p:spTree>${TREE}${shapes.join("")}</p:spTree></p:cSld></p:sld>`;
    files[`ppt/slides/_rels/slide${n + 1}.xml.rels`] = rels(links);
  });
  return packPptx(files, media, pages.length, width, height);
}
