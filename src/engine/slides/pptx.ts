/** The deck as an editable PowerPoint file, with each box where the screen has it. */
import { strToU8, type Zippable } from "fflate";
import { box, NS, packPptx, rels, TREE } from "../core/pptx-package";
import { xmlText } from "../core/xml-text";
import { boxPlace, fitSize, HEIGHT, PLACES, points, themeOf, WIDTH, type Deck, type Place } from "./deck";

const hex = (color: string) => color.slice(1).toUpperCase();
const ANCHOR = { top: "t", middle: "ctr", bottom: "b" };

export function deckPptx(deck: Deck): Uint8Array<ArrayBuffer> {
  const theme = themeOf(deck);
  const files: Record<string, string> = {};
  const media: Zippable = {};
  const face = theme.font === "serif" ? "Georgia" : "Calibri";
  deck.slides.forEach((slide, n) => {
    const links: [string, string][] = [["slideLayout", "../slideLayouts/slideLayout1.xml"]];
    const text = (at: Place, words: string, id: number, shape: "text" | "rect" | "ellipse" = "text") => {
      const size = fitSize(words, at);
      const paragraphs = points(words)
        .map(({ text, depth }) => {
          const bullet = at.bullets && text;
          const indent = Math.round(size * 1.1 * 12700);
          return `<a:p><a:pPr algn="${at.align === "center" ? "ctr" : "l"}" marL="${bullet ? (depth + 1) * indent : 0}" indent="${bullet ? -indent : 0}">${bullet ? `<a:buClr><a:srgbClr val="${hex(theme.accent)}"/></a:buClr><a:buChar char="•"/>` : "<a:buNone/>"}</a:pPr><a:r><a:rPr lang="en-US" sz="${size * 100}" b="${at.bold ? 1 : 0}" dirty="0"><a:solidFill><a:srgbClr val="${hex(theme[at.color])}"/></a:solidFill><a:latin typeface="${face}"/></a:rPr><a:t>${xmlText(text)}</a:t></a:r></a:p>`;
        })
        .join("");
      return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${at.part} ${id}"/><p:cNvSpPr${shape === "text" ? ' txBox="1"' : ""}/><p:nvPr/></p:nvSpPr><p:spPr>${box(at.x, at.y, at.width, at.height)}<a:prstGeom prst="${shape === "ellipse" ? "ellipse" : "rect"}"><a:avLst/></a:prstGeom>${shape === "text" ? "" : `<a:solidFill><a:srgbClr val="${hex(theme.accent)}"><a:alpha val="22000"/></a:srgbClr></a:solidFill><a:ln w="25400"><a:solidFill><a:srgbClr val="${hex(theme.accent)}"/></a:solidFill></a:ln>`}</p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" rIns="0" tIns="0" bIns="0" anchor="${ANCHOR[at.anchor]}"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paragraphs}</p:txBody></p:sp>`;
    };
    const picture = (at: Place, id: number) => {
      const { src, width, height } = slide.picture!;
      const type = src.startsWith("data:image/png") ? "png" : "jpeg";
      const file = `image${n + 1}.${type}`;
      media[`ppt/media/${file}`] = strToU8(atob(src.slice(src.indexOf(",") + 1)), true);
      links.push(["image", `../media/${file}`]);
      const scale = Math.min(at.width / width, at.height / height);
      const [w, h] = [width * scale, height * scale];
      return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Picture ${id}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${box(at.x + (at.width - w) / 2, at.y + (at.height - h) / 2, w, h)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
    };
    const shapes = PLACES[slide.layout]
      .map((at, i) => {
        if (at.part === "picture") return slide.picture ? picture(at, i + 2) : "";
        const words = slide[at.part];
        return words.trim() ? text(at, words, i + 2) : "";
      })
      .join("");
    // Numbered after the layout's own, which are never more than a handful.
    const placed = (slide.boxes ?? []).map((one, i) => text(boxPlace(one), one.text, 20 + i, one.shape)).join("");
    files[`ppt/slides/slide${n + 1}.xml`] = `<p:sld ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${hex(theme.bg)}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${TREE}${shapes}${placed}</p:spTree></p:cSld></p:sld>`;
    files[`ppt/slides/_rels/slide${n + 1}.xml.rels`] = rels(links);
  });
  return packPptx(files, media, deck.slides.length, WIDTH, HEIGHT);
}
