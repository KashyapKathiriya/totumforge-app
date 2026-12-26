import { ToolError, type EngineFile } from "../../core/contract";
import type { Block, Span } from "../../core/html-blocks";
import { child, children, dataUrl, descendants, openPackage, textOf, type Package, type XmlNode } from "../../core/ooxml";

export interface Converted {
  blocks: Block[];
  /** What could not be carried over, with how often it happened. */
  dropped: Map<string, number>;
  images: number;
}

const FIX = "Add a .docx file. Older .doc files must be saved as .docx first.";
const PICTURES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };
const val = (node: XmlNode | undefined) => node?.attrs["w:val"];
const on = (node: XmlNode | undefined) => !!node && !["0", "false", "none"].includes(val(node) ?? "");

/** Heading level of each paragraph style, from its name or outline level. */
async function headingStyles(pack: Package) {
  const levels = new Map<string, number>();
  const styles = child(await pack.xml("word/styles.xml"), "styles");
  for (const style of children(styles, "style")) {
    const id = style.attrs["w:styleId"];
    const name = val(child(style, "name")) ?? "";
    const outline = val(child(style, "pPr", "outlineLvl"));
    const named = /^heading (\d)$/i.exec(name);
    if (named) levels.set(id, Number(named[1]));
    else if (/^title$/i.test(name)) levels.set(id, 1);
    else if (outline !== undefined && Number(outline) < 6) levels.set(id, Number(outline) + 1);
  }
  return levels;
}

/** The list a paragraph style puts its paragraphs in, also through the style it is based on. */
async function styleLists(pack: Package) {
  const styles = new Map(
    children(child(await pack.xml("word/styles.xml"), "styles"), "style").map((style) => [style.attrs["w:styleId"], style]),
  );
  return (id: string) => {
    let numId: string | undefined;
    let ilvl: string | undefined;
    const seen = new Set<XmlNode>();
    for (let style = styles.get(id); style && !seen.has(style); style = styles.get(val(child(style, "basedOn")) ?? "")) {
      seen.add(style);
      numId ??= val(child(style, "pPr", "numPr", "numId"));
      ilvl ??= val(child(style, "pPr", "numPr", "ilvl"));
    }
    return { numId, ilvl };
  };
}

/** Which list levels are numbered. */
async function listKinds(pack: Package) {
  const root = child(await pack.xml("word/numbering.xml"), "numbering");
  const abstract = new Map(
    children(root, "abstractNum").map((node) => [
      node.attrs["w:abstractNumId"],
      new Map(
        children(node, "lvl").map((level) => [
          level.attrs["w:ilvl"],
          { ordered: !["bullet", "none"].includes(val(child(level, "numFmt")) ?? ""), start: Number(val(child(level, "start")) ?? 1) },
        ]),
      ),
    ]),
  );
  return new Map(children(root, "num").map((node) => [node.attrs["w:numId"], abstract.get(val(child(node, "abstractNumId")) ?? "")]));
}

export async function convertDocx(file: EngineFile, images: boolean): Promise<Converted> {
  const pack = await openPackage(file, FIX);
  const main = "word/document.xml";
  const body = child(await pack.xml(main), "document", "body");
  if (!body) throw new ToolError("unsupported_format", `${file.name} is not a Word document.`, { fix: FIX });
  const rels = await pack.rels(main);
  const headings = await headingStyles(pack);
  const lists = await listKinds(pack);
  const styleList = await styleLists(pack);
  const dropped = new Map<string, number>();
  const drop = (what: string) => dropped.set(what, (dropped.get(what) ?? 0) + 1);
  const counters = new Map<string, number>();
  const notes: string[] = [];
  let pictures = 0;
  let pictureBytes = 0;
  const footnotes = new Map(
    children(child(await pack.xml("word/footnotes.xml"), "footnotes"), "footnote").map((node) => [node.attrs["w:id"], textOf(node).trim()]),
  );

  const picture = async (node: XmlNode): Promise<Block | null> => {
    const blip = descendants(node, "blip")[0] ?? descendants(node, "imagedata")[0];
    const rel = rels.get(blip?.attrs["r:embed"] ?? blip?.attrs["r:id"] ?? "");
    if (!rel || rel.external) return (drop(descendants(node, "chart").length ? "chart" : "drawing or shape"), null);
    const type = PICTURES[rel.target.split(".").pop()!.toLowerCase()];
    if (!type) return (drop("picture in a format browsers cannot show"), null);
    if (!images) return (drop("picture (turned off)"), null);
    const bytes = await pack.bytes(rel.target);
    if (!bytes) return (drop("missing picture"), null);
    pictureBytes += bytes.length;
    if (pictureBytes > 20 * 1024 ** 2) return (drop("picture over the 20 MB limit"), null);
    pictures++;
    const about = descendants(node, "docPr")[0]?.attrs.descr ?? "";
    return { type: "image", src: dataUrl(bytes, type), alt: about.replace(/\s+/g, " ") };
  };

  /** The text of one paragraph, and the pictures found in it. */
  const inline = async (node: XmlNode, spans: Span[], after: Block[], href?: string): Promise<void> => {
    for (const part of node.children) {
      if (part.name === "r") {
        const props = child(part, "rPr");
        const style: Omit<Span, "text"> = {
          b: on(child(props, "b")) || undefined,
          i: on(child(props, "i")) || undefined,
          strike: on(child(props, "strike")) || undefined,
          code: /consolas|courier|mono/i.test(child(props, "rFonts")?.attrs["w:ascii"] ?? "") || undefined,
          href,
        };
        if (child(props, "vanish")) continue;
        for (const item of part.children) {
          if (item.name === "t") spans.push({ ...style, text: textOf(item) });
          else if (item.name === "tab") spans.push({ ...style, text: " " });
          else if (item.name === "br" || item.name === "cr") {
            if (item.attrs["w:type"] !== "page") spans.push({ text: "\n" });
          } else if (item.name === "noBreakHyphen") spans.push({ ...style, text: "-" });
          else if (item.name === "sym") drop("symbol character");
          else if (item.name === "footnoteReference") {
            const note = footnotes.get(item.attrs["w:id"]);
            if (note) spans.push({ text: `[${notes.push(note)}]` });
          } else if (item.name === "drawing" || item.name === "pict" || item.name === "object" || item.name === "AlternateContent") {
            if (descendants(item, "txbxContent").length) drop("text box");
            else {
              const found = await picture(item);
              if (found) after.push(found);
            }
          } else if (item.name === "commentReference") drop("comment");
        }
      } else if (part.name === "hyperlink") {
        const rel = rels.get(part.attrs["r:id"] ?? "");
        await inline(part, spans, after, rel?.external ? rel.target : href);
      } else if (part.name === "del" || part.name === "moveFrom") drop("tracked deletion");
      else if (part.name === "oMath" || part.name === "oMathPara") {
        drop("equation (kept as plain letters)");
        spans.push({ text: textOf(part) });
      } else if (part.name !== "pPr") await inline(part, spans, after, href);
    }
  };

  /** Joins neighbours with the same style, so that Markdown marks do not pile up. */
  const merge = (spans: Span[]) =>
    spans.reduce<Span[]>((out, span) => {
      const last = out[out.length - 1];
      const same =
        last && last.text !== "\n" && span.text !== "\n" && (["b", "i", "code", "strike", "href"] as const).every((key) => last[key] === span[key]);
      if (same) last.text += span.text;
      else if (span.text) out.push({ ...span });
      return out;
    }, []);

  const paragraph = async (node: XmlNode): Promise<Block[]> => {
    const props = child(node, "pPr");
    const spans: Span[] = [];
    const after: Block[] = [];
    await inline(node, spans, after);
    const clean = merge(spans);
    if (!clean.some((span) => span.text.trim())) return after;
    const level = headings.get(val(child(props, "pStyle")) ?? "");
    const styled = styleList(val(child(props, "pStyle")) ?? "");
    const numId = val(child(props, "numPr", "numId")) ?? styled.numId;
    if (level) return [{ type: "heading", level: Math.min(6, level), spans: clean.map(({ text, href }) => ({ text, href })) }, ...after];
    if (numId && numId !== "0") {
      const depth = Number(val(child(props, "numPr", "ilvl")) ?? styled.ilvl ?? 0);
      const kind = lists.get(numId)?.get(String(depth));
      let marker = "•";
      if (kind?.ordered) {
        const key = `${numId}:${depth}`;
        const next = counters.get(key) ?? kind.start;
        counters.set(key, next + 1);
        // A new item starts the numbering of deeper levels again.
        for (const other of [...counters.keys()]) if (other.startsWith(`${numId}:`) && Number(other.split(":")[1]) > depth) counters.delete(other);
        marker = `${next}.`;
      }
      return [{ type: "item", spans: clean, depth, marker, quote: 0 }, ...after];
    }
    return [{ type: "paragraph", spans: clean, quote: /quote/i.test(val(child(props, "pStyle")) ?? "") ? 1 : 0 }, ...after];
  };

  const blocks: Block[] = [];
  const walk = async (node: XmlNode) => {
    for (const part of node.children) {
      if (part.name === "p") blocks.push(...(await paragraph(part)));
      else if (part.name === "tbl") {
        const rows: Span[][][] = [];
        const later: Block[] = [];
        for (const row of children(part, "tr")) {
          const cells: Span[][] = [];
          for (const cell of children(row, "tc")) {
            const spans: Span[] = [];
            for (const p of descendants(cell, "p")) {
              if (spans.length) spans.push({ text: "\n" });
              await inline(p, spans, later);
            }
            cells.push(merge(spans));
            const wide = Number(val(child(cell, "tcPr", "gridSpan")) ?? 1);
            if (wide > 1) {
              drop("merged table cell");
              for (let i = 1; i < wide; i++) cells.push([]);
            }
          }
          rows.push(cells);
        }
        if (rows.length) blocks.push({ type: "table", rows, header: true }, ...later);
      } else if (part.name !== "sectPr") await walk(part);
    }
  };
  await walk(body);
  notes.forEach((note, i) => blocks.push({ type: "paragraph", spans: [{ text: `[${i + 1}] ${note}` }], quote: 0 }));
  if (pack.paths.some((path) => /^word\/(header|footer)\d*\.xml$/.test(path))) {
    let words = "";
    for (const path of pack.paths.filter((p) => /^word\/(header|footer)\d*\.xml$/.test(p)))
      words += descendants(await pack.xml(path), "t")
        .map(textOf)
        .join("");
    if (words.trim()) drop("page header or footer");
  }
  return { blocks, dropped, images: pictures };
}
