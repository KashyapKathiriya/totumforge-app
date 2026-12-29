import { strToU8, zipSync, type Zippable } from "fflate";
import type { PageContent } from "../../core/pdf-content";
import { rowsOf } from "../../core/pdf-structure";
import { XML_HEAD, xmlText } from "../../core/xml-text";

const NS =
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const TYPE = "application/vnd.openxmlformats-officedocument.presentationml";
const emu = (points: number) => Math.round(points * 12700);

const rels = (list: [string, string][]) =>
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([type, target], i) => `<Relationship Id="rId${i + 1}" Type="${REL}/${type}" Target="${target}"/>`).join("")}</Relationships>`;
const TREE = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';
const box = (x: number, y: number, w: number, h: number) => `<a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm>`;

const COLORS = ["000000", "FFFFFF", "1F2937", "E5E7EB", "2563EB", "DC2626", "16A34A", "D97706", "7C3AED", "0891B2", "0563C1", "954F72"];
const NAMES = ["dk1", "lt1", "dk2", "lt2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "hlink", "folHlink"];
const solid = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
const THEME = `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Plain"><a:themeElements><a:clrScheme name="Plain">${NAMES.map((name, i) => `<a:${name}><a:srgbClr val="${COLORS[i]}"/></a:${name}>`).join("")}</a:clrScheme><a:fontScheme name="Plain"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Plain"><a:fillStyleLst>${solid.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${`<a:ln>${solid}</a:ln>`.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${"<a:effectStyle><a:effectLst/></a:effectStyle>".repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${solid.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;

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
  const override = (part: string, kind: string) => `<Override PartName="/ppt/${part}.xml" ContentType="${kind}+xml"/>`;
  Object.assign(files, {
    "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${override("presentation", `${TYPE}.presentation.main`)}${override("slideMasters/slideMaster1", `${TYPE}.slideMaster`)}${override("slideLayouts/slideLayout1", `${TYPE}.slideLayout`)}${override("theme/theme1", "application/vnd.openxmlformats-officedocument.theme")}${pages.map((_, i) => override(`slides/slide${i + 1}`, `${TYPE}.slide`)).join("")}</Types>`,
    "_rels/.rels": rels([["officeDocument", "ppt/presentation.xml"]]),
    "ppt/presentation.xml": `<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${pages.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join("")}</p:sldIdLst><p:sldSz cx="${Math.max(914400, emu(width))}" cy="${Math.max(914400, emu(height))}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
    "ppt/_rels/presentation.xml.rels": rels([
      ["slideMaster", "slideMasters/slideMaster1.xml"],
      ["theme", "theme/theme1.xml"],
      ...pages.map((_, i): [string, string] => ["slide", `slides/slide${i + 1}.xml`]),
    ]),
    "ppt/slideMasters/slideMaster1.xml": `<p:sldMaster ${NS}><p:cSld><p:spTree>${TREE}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`,
    "ppt/slideMasters/_rels/slideMaster1.xml.rels": rels([
      ["slideLayout", "../slideLayouts/slideLayout1.xml"],
      ["theme", "../theme/theme1.xml"],
    ]),
    "ppt/slideLayouts/slideLayout1.xml": `<p:sldLayout ${NS} type="blank"><p:cSld name="Blank"><p:spTree>${TREE}</p:spTree></p:cSld></p:sldLayout>`,
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels": rels([["slideMaster", "../slideMasters/slideMaster1.xml"]]),
    "ppt/theme/theme1.xml": THEME,
  });
  return zipSync({
    ...Object.fromEntries(Object.entries(files).map(([path, xml]) => [path, strToU8(XML_HEAD + xml)])),
    ...media,
  }) as Uint8Array<ArrayBuffer>;
}
