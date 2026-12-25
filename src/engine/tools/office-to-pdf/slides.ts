/** Puts the text, pictures and tables of each slide where the file says they are. */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "@cantoo/pdf-lib";
import { ToolError } from "../../core/contract";
import { child, children, descendants, textOf, type Package, type XmlNode } from "../../core/ooxml";

/** Slide files measure in English Metric Units, 12,700 to a point. */
const EMU = 12_700;
interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Turns a place inside a group into a place on the slide. */
type Place = (frame: Frame) => Frame;

function frameOf(xfrm: XmlNode | undefined): Frame | undefined {
  const off = child(xfrm, "off")?.attrs;
  const ext = child(xfrm, "ext")?.attrs;
  if (!off || !ext) return undefined;
  return { x: Number(off.x) / EMU, y: Number(off.y) / EMU, w: Number(ext.cx) / EMU, h: Number(ext.cy) / EMU };
}
const placeholder = (shape: XmlNode) => child(shape, "nvSpPr", "nvPr", "ph")?.attrs;

export async function drawSlides(pack: Package, name: string, signal: AbortSignal) {
  const main = "ppt/presentation.xml";
  const presentation = child(await pack.xml(main), "presentation");
  const rels = await pack.rels(main);
  const size = child(presentation, "sldSz")?.attrs;
  const [width, height] = [Number(size?.cx ?? 12_192_000) / EMU, Number(size?.cy ?? 6_858_000) / EMU];
  const ids = children(child(presentation, "sldIdLst"), "sldId");
  if (ids.length > 500) throw new ToolError("too_large", `${name} has more than 500 slides.`, { fix: "Split the presentation first." });

  const pdf = await PDFDocument.create();
  const fonts = [await pdf.embedFont(StandardFonts.Helvetica), await pdf.embedFont(StandardFonts.HelveticaBold)];
  const known = new Set(fonts[0].getCharacterSet());
  const unknown = new Set<string>();
  const lost = new Set(["backgrounds, colors and themes", "animations and notes"]);
  const clean = (text: string) =>
    Array.from(text.replace(/[\t\u000b]/g, " "), (c) => (known.has(c.codePointAt(0)!) ? c : (unknown.add(c), "?"))).join("");

  /** The shapes of a layout or master, for places that a slide does not repeat. */
  const inherited = async (part: string, kind: string) => {
    const rel = [...(await pack.rels(part)).values()].find((r) => r.type.endsWith(`/${kind}`));
    if (!rel) return { part: "", shapes: [] as XmlNode[] };
    return { part: rel.target, shapes: descendants(await pack.xml(rel.target), "sp") };
  };

  const drawText = (page: PDFPage, frame: Frame, body: XmlNode, defaults: number, bulleted: boolean, centred: boolean) => {
    const paragraphs = children(body, "p").map((p) => {
      const props = child(p, "pPr");
      const runs = p.children.filter((c) => c.name === "r" || c.name === "fld" || c.name === "br");
      const text = runs.map((r) => (r.name === "br" ? "\n" : textOf(child(r, "t")))).join("");
      const first = child(
        runs.find((r) => r.name === "r"),
        "rPr",
      );
      return {
        text,
        points: first?.attrs.sz ? Number(first.attrs.sz) / 100 : defaults,
        font: fonts[first?.attrs.b === "1" || centred ? 1 : 0],
        level: Number(props?.attrs.lvl ?? 0),
        bullet: !!text && !child(props, "buNone") && (bulleted || !!child(props, "buChar") || !!child(props, "buAutoNum")),
        align: props?.attrs.algn ?? (centred ? "ctr" : "l"),
      };
    });
    const pad = 7;
    const layout = (scale: number) =>
      paragraphs.flatMap((p) => {
        const points = p.points * scale;
        const indent = p.level * 18 * scale + (p.bullet ? points : 0);
        const max = Math.max(points, frame.w - pad * 2 - indent);
        const lines: { text: string; points: number; font: PDFFont; indent: number; bullet: boolean; align: string }[] = [];
        for (const part of p.text.split("\n")) {
          let line = "";
          for (const word of clean(part).split(/\s+/)) {
            const next = line ? `${line} ${word}` : word;
            if (line && p.font.widthOfTextAtSize(next, points) > max) {
              lines.push({ ...p, text: line, points, indent, bullet: false });
              line = word;
            } else line = next;
          }
          lines.push({ ...p, text: line, points, indent, bullet: false });
        }
        if (lines[0]) lines[0].bullet = p.bullet;
        return lines;
      });
    let lines = layout(1);
    const tall = () => lines.reduce((sum, line) => sum + line.points * 1.2, 0);
    // Text that does not fit is made smaller, as PowerPoint does.
    for (let scale = 0.9; tall() > frame.h - pad && scale > 0.4; scale -= 0.1) lines = layout(scale);
    let y = height - frame.y - (centred ? Math.max(0, (frame.h - tall()) / 2) : pad / 2);
    for (const line of lines) {
      y -= line.points * 1.2;
      const w = line.font.widthOfTextAtSize(line.text, line.points);
      const x = line.align === "ctr" ? frame.x + (frame.w - w) / 2 : line.align === "r" ? frame.x + frame.w - pad - w : frame.x + pad + line.indent;
      const at = { y: y + line.points * 0.25, size: line.points, font: line.font, color: rgb(0.08, 0.09, 0.1) };
      if (line.bullet) page.drawText("•", { ...at, x: x - line.points * 0.8 });
      if (line.text.trim()) page.drawText(line.text, { ...at, x });
    }
  };

  for (const id of ids) {
    signal.throwIfAborted();
    const part = rels.get(id.attrs["r:id"])?.target;
    const slide = part ? child(await pack.xml(part), "sld") : undefined;
    if (!part || !slide || slide.attrs.show === "0") continue;
    const page = pdf.addPage([width, height]);
    const slideRels = await pack.rels(part);
    const layout = await inherited(part, "slideLayout");
    const master = layout.part ? await inherited(layout.part, "slideMaster") : { shapes: [] as XmlNode[] };
    const fallback = (ph: Record<string, string>) => {
      for (const shapes of [layout.shapes, master.shapes]) {
        const found = shapes.find((s) => {
          const other = placeholder(s);
          return other && (ph.idx && other.idx ? other.idx === ph.idx : (other.type ?? "body") === (ph.type ?? "body").replace("ctrTitle", "title"));
        });
        const frame = frameOf(child(found, "spPr", "xfrm"));
        if (frame) return frame;
      }
      return undefined;
    };
    let unplaced = 0;
    const walk = async (tree: XmlNode | undefined, place: Place, depth: number) => {
      for (const shape of tree?.children ?? []) {
        if (shape.name === "sp") {
          const body = child(shape, "txBody");
          if (!body || !textOf(body).trim()) continue;
          const ph = placeholder(shape);
          const own = frameOf(child(shape, "spPr", "xfrm"));
          const found = own ? place(own) : ph ? fallback(ph) : undefined;
          const frame = found ?? { x: 36, y: 36 + unplaced++ * 80, w: width - 72, h: 72 };
          const title = ph?.type === "title" || ph?.type === "ctrTitle";
          const isBody = !!ph && (!ph.type || ph.type === "body" || ph.type === "obj");
          drawText(page, frame, body, title ? 40 : ph?.type === "subTitle" ? 24 : isBody ? 24 : 18, isBody, title);
        } else if (shape.name === "pic") {
          const rel = slideRels.get(child(shape, "blipFill", "blip")?.attrs["r:embed"] ?? "");
          const own = frameOf(child(shape, "spPr", "xfrm"));
          const bytes = rel && !rel.external ? await pack.bytes(rel.target) : undefined;
          let image;
          try {
            if (bytes) image = bytes[0] === 0x89 ? await pdf.embedPng(bytes) : bytes[0] === 0xff ? await pdf.embedJpg(bytes) : undefined;
          } catch {
            image = undefined;
          }
          if (!image || !own) {
            lost.add("some pictures");
            continue;
          }
          const f = place(own);
          page.drawImage(image, { x: f.x, y: height - f.y - f.h, width: f.w, height: f.h });
        } else if (shape.name === "graphicFrame") {
          const table = descendants(shape, "tbl")[0];
          const own = frameOf(child(shape, "xfrm"));
          if (!table || !own) {
            lost.add("charts and diagrams");
            continue;
          }
          const f = place(own);
          const columns = children(child(table, "tblGrid"), "gridCol").map((c) => Number(c.attrs.w) / EMU);
          const scale = place({ x: 0, y: 0, w: 1, h: 1 }).w;
          let top = f.y;
          for (const row of children(table, "tr")) {
            const rowHeight = Number(row.attrs.h) / EMU;
            let x = f.x;
            children(row, "tc").forEach((cell, c) => {
              const w = (columns[c] ?? 60) * scale;
              page.drawRectangle({
                x,
                y: height - top - rowHeight,
                width: w,
                height: rowHeight,
                borderColor: rgb(0.7, 0.72, 0.75),
                borderWidth: 0.6,
              });
              const body = child(cell, "txBody");
              if (body) drawText(page, { x, y: top, w, h: rowHeight }, body, 14, false, false);
              x += w;
            });
            top += rowHeight;
          }
        } else if (shape.name === "grpSp" && depth < 8) {
          const xfrm = child(shape, "grpSpPr", "xfrm");
          const outer = frameOf(xfrm);
          const inner = frameOf({
            name: "",
            attrs: {},
            text: "",
            children: (xfrm?.children ?? []).flatMap((c) =>
              c.name === "chOff" ? [{ ...c, name: "off" }] : c.name === "chExt" ? [{ ...c, name: "ext" }] : [],
            ),
          });
          const within: Place =
            outer && inner && inner.w && inner.h
              ? (f) =>
                  place({
                    x: outer.x + ((f.x - inner.x) * outer.w) / inner.w,
                    y: outer.y + ((f.y - inner.y) * outer.h) / inner.h,
                    w: (f.w * outer.w) / inner.w,
                    h: (f.h * outer.h) / inner.h,
                  })
              : place;
          await walk(shape, within, depth + 1);
        } else if (shape.name === "AlternateContent") await walk(child(shape, "Fallback"), place, depth + 1);
      }
    };
    await walk(child(slide, "cSld", "spTree"), (frame) => frame, 0);
  }
  if (!pdf.getPageCount()) throw new ToolError("invalid_input", `${name} has no visible slides.`, { fix: "Add a presentation with slides." });
  return { pdf, unknown, lost: [...lost] };
}
